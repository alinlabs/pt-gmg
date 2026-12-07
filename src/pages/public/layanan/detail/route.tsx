import { Link, useLoaderData } from 'react-router';
import type { Route } from './+types/route';
import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '@/components/layout/public-layout';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { getPublicSiteUrl } from '@/config/env.server';
import { buildPageMeta } from '@/lib/seo/metadata';
import { buildBreadcrumbSchema, buildServiceSchema } from '@/lib/seo/schema';
import { buildConsultationPath } from '@/lib/validasi/layanan-query';
import { getRepository } from '@/services/repository';
import { SectionPortofolioLayanan } from '../components/section-portofolio-layanan';

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) {
    return buildPageMeta({
      title: 'Layanan Tidak Ditemukan — PT Galaksi Mitra Gemilang (GMG)',
      description: 'Halaman layanan yang diminta tidak tersedia.',
      noindex: true,
    });
  }

  return buildPageMeta({
    title: loaderData.layanan.seoTitle,
    description: loaderData.layanan.seoDescription,
    canonicalUrl: `${loaderData.siteUrl}/layanan/${loaderData.layanan.slug}`,
  });
}

export async function loader({ params, request }: Route.LoaderArgs) {
  const repo = getRepository();
  const siteUrl = getPublicSiteUrl(request.url);
  const slug = params.slug ?? '';

  const [situs, layanan, semuaLayanan, portofolioTerkait] = await Promise.all([
    repo.getPengaturanSitus(),
    repo.getLayananBySlug(slug),
    repo.listLayananPublik(),
    repo.listPortofolioPublik(slug),
  ]);

  if (!layanan) {
    throw new Response('Layanan tidak ditemukan.', { status: 404 });
  }

  const layananLainnya = semuaLayanan.filter((item) => item.slug !== slug);

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Beranda', url: `${siteUrl}/` },
    { name: 'Layanan Kami', url: `${siteUrl}/layanan` },
    { name: layanan.nama, url: `${siteUrl}/layanan/${layanan.slug}` },
  ]);

  const serviceSchema = buildServiceSchema(layanan, situs, siteUrl);

  return {
    siteUrl,
    situs,
    layanan,
    layananLainnya,
    portofolioTerkait,
    breadcrumbSchema,
    serviceSchema,
  };
}

export default function LayananDetailRoute() {
  const {
    situs,
    layanan,
    layananLainnya,
    portofolioTerkait,
    breadcrumbSchema,
    serviceSchema,
  } = useLoaderData<typeof loader>();

  return (
    <PublicLayout situs={situs}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema) }}
      />

      <section className="border-b border-[var(--warna-border)] bg-[var(--warna-latar)] py-14 sm:py-18">
        <Container>
          <Breadcrumb
            items={[
              { label: 'Beranda', to: '/' },
              { label: 'Layanan Kami', to: '/layanan' },
              { label: layanan.nama },
            ]}
          />

          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="tabular-nums text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                Pilar {String(layanan.urutan).padStart(2, '0')} · Layanan GMG
              </p>
              <h1 className="mt-2 text-[clamp(1.875rem,3.6vw,2.75rem)] font-semibold leading-[1.16] text-[var(--warna-teks-utama)]">
                {layanan.nama}
              </h1>
              <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-[var(--warna-teks-sekunder)] sm:text-lg">
                {layanan.ringkasan}
              </p>
              <p className="mt-4 max-w-[64ch] text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                {layanan.konteksKebutuhan}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to={buildConsultationPath(layanan.slug)}
                  className={buttonVariants({
                    variant: 'primary',
                    size: 'md',
                    className: 'group',
                  })}
                >
                  Konsultasikan {layanan.nama}
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  to="/layanan"
                  className={buttonVariants({ variant: 'outline', size: 'md' })}
                >
                  Semua Pilar Layanan
                </Link>
              </div>
            </div>

            <aside
              aria-label="Organisasi sasaran dan ruang lingkup"
              className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-6 shadow-[var(--bayangan-halus)] lg:col-span-5"
            >
              <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                Kesesuaian Kebutuhan Organisasi
              </p>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                {layanan.sasaranOrganisasi.map((sasaran) => (
                  <li key={sasaran} className="flex items-start gap-2.5">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-[var(--warna-aksen-emas)]"
                      aria-hidden="true"
                    />
                    <span>{sasaran}</span>
                  </li>
                ))}
              </ul>

              {layanan.catatanLingkup && (
                <div
                  role="note"
                  className="mt-5 rounded-md border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan-sekunder)] p-4 text-xs leading-relaxed text-[var(--warna-teks-utama)]"
                >
                  <p className="font-semibold">Penegasan Ruang Lingkup Resmi</p>
                  <p className="mt-1 text-[var(--warna-teks-sekunder)]">
                    {layanan.catatanLingkup}
                  </p>
                </div>
              )}
            </aside>
          </div>
        </Container>
      </section>

      {layanan.fiturSpesifik && layanan.fiturSpesifik.length > 0 && (
        <section
          aria-labelledby="fitur-spesifik-judul"
          className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] py-14 sm:py-18"
        >
          <Container>
            <SectionHeading
              id="fitur-spesifik-judul"
              as="h2"
              eyebrow="Kapabilitas Terstruktur"
              title={`Fitur & Ruang Lingkup ${layanan.nama}`}
              description="Setiap sub-layanan dapat dipilih secara spesifik saat mengisi formulir konsultasi kebutuhan."
            />

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {layanan.fiturSpesifik.map((fitur) => (
                <Card key={fitur.judul} className="flex flex-col justify-between">
                  <CardHeader>
                    {fitur.saluran && fitur.saluran.length > 0 && (
                      <p className="text-[11px] font-semibold tracking-wide text-[var(--warna-aksen-emas)]">
                        {fitur.saluran.join(' · ')}
                      </p>
                    )}
                    <CardTitle className="mt-1">{fitur.judul}</CardTitle>
                    <CardDescription>{fitur.deskripsi}</CardDescription>
                  </CardHeader>
                  <CardFooter className="border-t border-[var(--warna-border)] pt-4">
                    <Link
                      to={buildConsultationPath(layanan.slug, fitur.judul)}
                      className="group inline-flex items-center gap-1.5 text-sm font-medium text-[var(--warna-aksen-emas)] hover:underline"
                    >
                      Pilih untuk Konsultasi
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
      )}

      <section
        aria-labelledby="proses-dan-keluaran-judul"
        className="border-b border-[var(--warna-border)] bg-[var(--warna-latar)] py-14 sm:py-18"
      >
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <SectionHeading
                id="proses-dan-keluaran-judul"
                as="h2"
                eyebrow="Alur Pelaksanaan"
                title="Tahapan Kerja Sama"
                description="Alur koordinasi dirancang jelas sejak diskusi awal hingga evaluasi pelaksanaan."
              />

              <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {layanan.alurKerja.map((step) => (
                  <li
                    key={step.langkah}
                    className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-5"
                  >
                    <p className="tabular-nums text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                      {step.langkah}
                    </p>
                    <h3 className="mt-1.5 text-base font-semibold text-[var(--warna-teks-utama)]">
                      {step.judul}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {step.deskripsi}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-6">
                <h3 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  Manfaat &amp; Keluaran Realistis
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                  {layanan.keluaranRealistis.map((hasil) => (
                    <li key={hasil} className="flex items-start gap-2.5">
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-[var(--warna-aksen-emas)]"
                        aria-hidden="true"
                      />
                      <span>{hasil}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] p-6">
                <h3 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                  Prasyarat &amp; Batas Lingkup
                </h3>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                  {layanan.prasyaratAtauBatasan.map((batas) => (
                    <li key={batas} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-[var(--warna-teks-muted)]"
                        aria-hidden="true"
                      />
                      <span>{batas}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section
        aria-labelledby="portofolio-terkait-judul"
        className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] py-14 sm:py-18"
      >
        <Container>
          <SectionHeading
            id="portofolio-terkait-judul"
            as="h2"
            eyebrow="Bukti Pekerjaan"
            title={`Portofolio Terkait ${layanan.nama}`}
            description="Hanya proyek yang telah diverifikasi dan memperoleh izin publikasi resmi yang ditampilkan."
          />
          <div className="mt-8">
            <SectionPortofolioLayanan
              items={portofolioTerkait}
              layananSlug={layanan.slug}
              emptyTitle={`Belum ada portofolio publik pada ${layanan.nama}`}
              emptyDescription="Dokumentasi studi kasus untuk pilar ini akan dipublikasikan setelah verifikasi akhir dan izin resmi dari mitra terkait."
            />
          </div>
        </Container>
      </section>

      <section
        aria-labelledby="layanan-lainnya-judul"
        className="bg-[var(--warna-latar)] py-14 sm:py-18"
      >
        <Container>
          <SectionHeading
            id="layanan-lainnya-judul"
            as="h2"
            eyebrow="Eksplorasi Layanan Lain"
            title="Pilar Solusi GMG Lainnya"
          />

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {layananLainnya.map((other) => (
              <Card key={other.id} className="flex flex-col justify-between">
                <CardHeader>
                  <p className="tabular-nums text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                    Pilar {String(other.urutan).padStart(2, '0')}
                  </p>
                  <CardTitle className="mt-1">{other.nama}</CardTitle>
                  <CardDescription>{other.ringkasan}</CardDescription>
                </CardHeader>
                <CardFooter className="border-t border-[var(--warna-border)] pt-4">
                  <Link
                    to={`/layanan/${other.slug}`}
                    className="group inline-flex items-center gap-1.5 text-sm font-medium text-[var(--warna-aksen-emas)] hover:underline"
                  >
                    Pelajari {other.nama}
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
    </PublicLayout>
  );
}
