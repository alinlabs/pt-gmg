import { Link, useLoaderData } from 'react-router';
import type { Route } from './+types/route';
import { ArrowRight, ExternalLink, FileDown } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { PublicLayout } from '@/components/layout/public-layout';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { buttonVariants } from '@/components/ui/button';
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
import { getPublicSiteUrl } from '@/config/env.server';
import { buildPageMeta } from '@/lib/seo/metadata';
import {
  buildBreadcrumbSchema,
  buildOrganizationSchema,
} from '@/lib/seo/schema';
import { sanitizeDocumentUrl } from '@/lib/validasi/safe-url';
import { getRepository } from '@/services/repository';

const KEMITRAAN_SEGMEN = [
  {
    judul: 'Manufaktur & Produsen',
    deskripsi:
      'Koordinasi penyediaan produk OEM dan White Label serta penyiapan kelengkapan administrasi proses TKDN antara pabrik dan pemilik merek.',
  },
  {
    judul: 'Distributor & Jaringan Perdagangan',
    deskripsi:
      'Penempatan tenaga penjualan berkompetensi dan pengelolaan kampanye pemasaran digital untuk memperluas cakupan pasar.',
  },
  {
    judul: 'UMKM & Startup',
    deskripsi:
      'Dukungan transformasi digital bertahap melalui pembuatan website, aplikasi web kustom, dan kanal iklan terarah.',
  },
  {
    judul: 'Korporasi & Sektor Pemerintahan',
    deskripsi:
      'Penyediaan solusi pengadaan sumber daya, teknologi, serta pendampingan koordinasi produk perangkat keras sesuai prosedur organisasi.',
  },
];

export function meta({ loaderData }: Route.MetaArgs) {
  const canonicalUrl = loaderData?.siteUrl
    ? `${loaderData.siteUrl}/tentang`
    : undefined;
  return buildPageMeta({
    title: 'Tentang Perusahaan — PT Galaksi Mitra Gemilang (GMG)',
    description:
      'Profil PT Galaksi Mitra Gemilang (GMG), berdiri sejak 2021 di Jakarta. Mitra pengadaan, Sales & Marketing, Software & AI Automation, serta fasilitasi OEM, White Label & TKDN.',
    canonicalUrl,
  });
}

export async function loader({ request }: Route.LoaderArgs) {
  const repo = getRepository();
  const siteUrl = getPublicSiteUrl(request.url);
  const [situs, layanan, dokumenLegal] = await Promise.all([
    repo.getPengaturanSitus(),
    repo.listLayananPublik(),
    repo.listDokumenLegalPublik(),
  ]);

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Beranda', url: `${siteUrl}/` },
    { name: 'Tentang', url: `${siteUrl}/tentang` },
  ]);

  const organizationSchema = buildOrganizationSchema(situs, siteUrl);

  return {
    siteUrl,
    situs,
    layanan,
    dokumenLegal,
    breadcrumbSchema,
    organizationSchema,
  };
}

export default function TentangRoute() {
  const {
    situs,
    layanan,
    dokumenLegal,
    breadcrumbSchema,
    organizationSchema,
  } = useLoaderData<typeof loader>();

  return (
    <PublicLayout situs={situs}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />

      <section className="border-b border-[var(--warna-border)] bg-[var(--warna-latar)] py-14 sm:py-18">
        <Container>
          <Breadcrumb
            items={[
              { label: 'Beranda', to: '/' },
              { label: 'Tentang' },
            ]}
          />

          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="tabular-nums text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                Berdiri Sejak {situs.tahunBerdiri} · {situs.kotaBerdiri}
              </p>
              <h1 className="mt-2 text-[clamp(1.875rem,3.6vw,2.75rem)] font-semibold leading-[1.16] text-[var(--warna-teks-utama)]">
                {situs.namaResmi} ({situs.namaSingkat})
              </h1>
              <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-[var(--warna-teks-sekunder)] sm:text-lg">
                {situs.ringkasanPerusahaan}
              </p>
              <p className="mt-4 max-w-[64ch] text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                Didirikan pada tahun {situs.tahunBerdiri} di {situs.kotaBerdiri},
                GMG menjalankan perannya sebagai mitra pengadaan dan koordinasi
                solusi bisnis dengan menjaga kejelasan ruang lingkup, kesesuaian
                kebutuhan operasional klien, serta transparansi pelaksanaan di
                lapangan.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/layanan"
                  className={buttonVariants({
                    variant: 'primary',
                    size: 'md',
                    className: 'group',
                  })}
                >
                  Lihat Tiga Pilar Layanan
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  to="/hubungi-kami"
                  className={buttonVariants({ variant: 'outline', size: 'md' })}
                >
                  Konsultasikan Kebutuhan
                </Link>
              </div>
            </div>

            <aside
              aria-label="Ringkasan identitas perusahaan"
              className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-6 shadow-[var(--bayangan-halus)] lg:col-span-5"
            >
              <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                Identitas &amp; Arah Bisnis
              </p>
              <dl className="mt-4 divide-y divide-[var(--warna-border)] text-sm">
                <div className="py-3 first:pt-0">
                  <dt className="text-xs text-[var(--warna-teks-muted)]">
                    Nama Entitas
                  </dt>
                  <dd className="mt-1 font-semibold text-[var(--warna-teks-utama)]">
                    {situs.namaResmi} ({situs.namaSingkat})
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs text-[var(--warna-teks-muted)]">
                    Tahun &amp; Kota Awal Berdiri
                  </dt>
                  <dd className="tabular-nums mt-1 font-semibold text-[var(--warna-teks-utama)]">
                    {situs.tahunBerdiri} · {situs.kotaBerdiri}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs text-[var(--warna-teks-muted)]">
                    Domain Resmi
                  </dt>
                  <dd className="mt-1 font-medium text-[var(--warna-teks-sekunder)]">
                    {situs.domainUtama}
                  </dd>
                </div>
                <div className="pt-3">
                  <dt className="text-xs text-[var(--warna-teks-muted)]">
                    Jangkauan Kemitraan
                  </dt>
                  <dd className="mt-1 font-medium text-[var(--warna-teks-sekunder)]">
                    Nasional &amp; internasional · Swasta, UMKM/Startup, dan
                    kebutuhan sektor pemerintahan
                  </dd>
                </div>
              </dl>
            </aside>
          </div>
        </Container>
      </section>

      <section
        aria-labelledby="sejarah-arah-judul"
        className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] py-14 sm:py-18"
      >
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                id="sejarah-arah-judul"
                as="h2"
                eyebrow="Perjalanan & Arah Bisnis"
                title="Menghubungkan Kebutuhan Usaha dengan Solusi Terkoordinasi"
                description="Sejak 2021, fokus kerja GMG berkembang dari dukungan komersial menjadi tiga pilar solusi yang saling melengkapi."
              />
            </div>

            <div className="space-y-4 lg:col-span-7">
              {layanan.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-[var(--warna-teks-utama)]">
                      {String(item.urutan).padStart(2, '0')} · {item.nama}
                    </h3>
                    <Link
                      to={`/layanan/${item.slug}`}
                      className="text-xs font-medium text-[var(--warna-aksen-emas)] hover:underline"
                    >
                      Lihat rincian layanan
                    </Link>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                    {item.ringkasan}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section
        aria-labelledby="kemitraan-judul"
        className="border-b border-[var(--warna-border)] bg-[var(--warna-latar)] py-14 sm:py-18"
      >
        <Container>
          <SectionHeading
            id="kemitraan-judul"
            as="h2"
            eyebrow="Kemitraan Lintas Industri"
            title="Cakupan Segmen Kerja Sama"
            description="GMG menjalin kolaborasi lintas industri dari sisi manufaktur hingga pemasaran. Nama maupun logo mitra hanya dipublikasikan apabila terdapat persetujuan resmi."
          />

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {KEMITRAAN_SEGMEN.map((segmen) => (
              <div
                key={segmen.judul}
                className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-5"
              >
                <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                  {segmen.judul}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                  {segmen.deskripsi}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section
        id="legalitas"
        aria-labelledby="legalitas-judul"
        className="scroll-mt-24 bg-[var(--warna-permukaan)] py-14 sm:py-18"
      >
        <Container>
          <SectionHeading
            id="legalitas-judul"
            as="h2"
            eyebrow="Tata Kelola & Keterbukaan"
            title="Dokumen & Legalitas Publik"
            description="Hanya dokumen dan nomor referensi yang telah mendapat persetujuan manajemen untuk dipublikasikan yang ditampilkan pada bagian ini."
          />

          <div className="mt-8">
            {dokumenLegal.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {dokumenLegal.map((doc) => {
                  const previewUrl = sanitizeDocumentUrl(doc.urlPreview);
                  const unduhUrl = sanitizeDocumentUrl(doc.urlUnduh);
                  return (
                    <Card key={doc.id}>
                      <CardHeader>
                        <p className="text-xs font-medium text-[var(--warna-aksen-emas)]">
                          {doc.jenisDokumen}
                          {doc.tanggalTerbit ? ` · ${doc.tanggalTerbit}` : ''}
                        </p>
                        <CardTitle>{doc.judul}</CardTitle>
                        <CardDescription>{doc.ringkasan}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-1 text-xs text-[var(--warna-teks-sekunder)]">
                        {doc.nomorReferensiPublik && (
                          <p className="tabular-nums">
                            Nomor Referensi: {doc.nomorReferensiPublik}
                          </p>
                        )}
                        {doc.penerbit && <p>Penerbit: {doc.penerbit}</p>}
                      </CardContent>
                      {(previewUrl || unduhUrl) && (
                        <CardFooter className="flex flex-wrap gap-3 border-t border-[var(--warna-border)] pt-4">
                          {previewUrl && (
                            <a
                              href={previewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={buttonVariants({
                                variant: 'outline',
                                size: 'sm',
                              })}
                            >
                              Pratinjau Dokumen
                              <ExternalLink
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </a>
                          )}
                          {unduhUrl && (
                            <a
                              href={unduhUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download
                              className={buttonVariants({
                                variant: 'ghost',
                                size: 'sm',
                              })}
                            >
                              Unduh File
                              <FileDown
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </a>
                          )}
                        </CardFooter>
                      )}
                    </Card>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Daftar dokumen legalitas publik belum ditayangkan"
                description="Untuk melindungi keamanan data perusahaan, dokumen internal sensitif tidak ditampilkan secara otomatis. Dokumen resmi yang disetujui untuk akses publik akan dicantumkan di sini setelah verifikasi manajemen."
                action={
                  <div className="flex flex-wrap justify-center gap-3">
                    <Link
                      to="/kebijakan-privasi"
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'sm',
                      })}
                    >
                      Kebijakan Privasi
                    </Link>
                    <Link
                      to="/syarat-ketentuan"
                      className={buttonVariants({
                        variant: 'ghost',
                        size: 'sm',
                      })}
                    >
                      Syarat &amp; Ketentuan
                    </Link>
                  </div>
                }
              />
            )}
          </div>
        </Container>
      </section>
    </PublicLayout>
  );
}
