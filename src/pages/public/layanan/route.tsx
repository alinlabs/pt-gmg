import { useLoaderData } from 'react-router';
import type { Route } from './+types/route';
import { PublicLayout } from '@/components/layout/public-layout';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { getPublicSiteUrl } from '@/config/env.server';
import { buildPageMeta } from '@/lib/seo/metadata';
import { buildBreadcrumbSchema } from '@/lib/seo/schema';
import { getRepository } from '@/services/repository';
import { LayananPillarSection } from './components/layanan-pillar-section';
import { SectionPortofolioLayanan } from './components/section-portofolio-layanan';

export function meta({ loaderData }: Route.MetaArgs) {
  const canonicalUrl = loaderData?.siteUrl
    ? `${loaderData.siteUrl}/layanan`
    : undefined;
  return buildPageMeta({
    title: 'Layanan Kami — PT Galaksi Mitra Gemilang (GMG)',
    description:
      'Tiga pilar layanan PT Galaksi Mitra Gemilang (GMG): Sales & Marketing (Direct Sales, Media Sosial, Paid Ads), Software & AI Automation, serta fasilitasi OEM, White Label & TKDN.',
    canonicalUrl,
  });
}

export async function loader({ request }: Route.LoaderArgs) {
  const repo = getRepository();
  const siteUrl = getPublicSiteUrl(request.url);
  const [situs, layanan, portofolio] = await Promise.all([
    repo.getPengaturanSitus(),
    repo.listLayananPublik(),
    repo.listPortofolioPublik(),
  ]);

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Beranda', url: `${siteUrl}/` },
    { name: 'Layanan Kami', url: `${siteUrl}/layanan` },
  ]);

  return { siteUrl, situs, layanan, portofolio, breadcrumbSchema };
}

export default function LayananRoute() {
  const { situs, layanan, portofolio, breadcrumbSchema } =
    useLoaderData<typeof loader>();

  return (
    <PublicLayout situs={situs}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <section className="border-b border-[var(--warna-border)] bg-[var(--warna-latar)] py-14 sm:py-18">
        <Container>
          <Breadcrumb
            items={[
              { label: 'Beranda', to: '/' },
              { label: 'Layanan Kami' },
            ]}
          />

          <SectionHeading
            as="h1"
            eyebrow="Tiga Pilar Layanan GMG"
            title="Solusi Penjualan & Pemasaran, Teknologi, serta Fasilitasi Produk"
            description="Setiap pilar layanan memiliki kapabilitas spesifik yang dirancang menyesuaikan konteks operasional perusahaan, sasaran komersial, dan kesiapan teknis mitra."
          />

          <nav
            aria-label="Navigasi pilar layanan"
            className="mt-8 flex flex-wrap items-center gap-2.5 border-t border-[var(--warna-border)] pt-6"
          >
            {layanan.map((item) => (
              <a
                key={item.slug}
                href={`#${item.slug}`}
                className="inline-flex min-h-9 items-center rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-3.5 py-1.5 text-xs font-medium text-[var(--warna-teks-utama)] transition-colors hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-aksen-emas)]"
              >
                {String(item.urutan).padStart(2, '0')} · {item.nama}
              </a>
            ))}
            <a
              href="#portofolio"
              className="inline-flex min-h-9 items-center rounded-md border border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] px-3.5 py-1.5 text-xs font-medium text-[var(--warna-teks-sekunder)] transition-colors hover:border-[var(--warna-aksen-emas)] hover:text-[var(--warna-teks-utama)]"
            >
              Portofolio Terverifikasi
            </a>
          </nav>

          <div className="mt-8 space-y-8">
            {layanan.map((item) => (
              <LayananPillarSection key={item.id} item={item} />
            ))}
          </div>
        </Container>
      </section>

      <section
        id="portofolio"
        aria-labelledby="portofolio-layanan-judul"
        className="scroll-mt-24 bg-[var(--warna-permukaan)] py-14 sm:py-18"
      >
        <Container>
          <SectionHeading
            id="portofolio-layanan-judul"
            as="h2"
            eyebrow="Rekam Pekerjaan"
            title="Portofolio Terverifikasi"
            description="Studi kasus yang dipublikasikan hanya berasal dari kerja sama yang telah memperoleh izin resmi."
          />
          <div className="mt-8">
            <SectionPortofolioLayanan items={portofolio} />
          </div>
        </Container>
      </section>
    </PublicLayout>
  );
}
