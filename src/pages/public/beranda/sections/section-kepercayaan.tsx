import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import type { PengaturanSitus } from '@/types/domain';

export interface SectionKepercayaanProps {
  situs: PengaturanSitus;
}

const SEGMEN_KEMITRAAN = [
  {
    judul: 'Manufaktur & Produsen',
    keterangan:
      'Koordinasi penyediaan produk OEM dan White Label serta persiapan dokumen terkait proses TKDN.',
  },
  {
    judul: 'Distributor & Perdagangan',
    keterangan:
      'Dukungan tenaga penjualan terlatih dan pemasaran digital untuk memperluas jangkauan pasar.',
  },
  {
    judul: 'UMKM & Startup',
    keterangan:
      'Pendampingan transformasi digital melalui pengembangan website, aplikasi, dan kanal iklan terarah.',
  },
  {
    judul: 'Korporasi & Sektor Pemerintahan',
    keterangan:
      'Pengadaan sumber daya dan solusi teknologi yang terstruktur sesuai kebutuhan operasional organisasi.',
  },
];

export function SectionKepercayaan({ situs }: SectionKepercayaanProps) {
  return (
    <section
      aria-labelledby="kepercayaan-judul"
      className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] py-14 sm:py-18"
    >
      <Container>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            id="kepercayaan-judul"
            as="h2"
            eyebrow={`Rekam Jejak Sejak ${situs.tahunBerdiri}`}
            title="Dibangun di Jakarta Melalui Kemitraan Lintas Industri"
            description="Sejak didirikan pada tahun 2021, GMG tumbuh bersama jaringan mitra dari pabrikan hingga distributor pada lingkup nasional maupun internasional untuk mendukung kebutuhan sektor swasta dan pemerintahan."
          />
          <Link
            to="/tentang"
            className="group inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--warna-aksen-emas)] whitespace-nowrap shrink-0 hover:underline"
          >
            Tentang GMG
            <ArrowRight
              className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 border-t border-[var(--warna-border)] pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {SEGMEN_KEMITRAAN.map((segmen) => (
            <div key={segmen.judul} className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                {segmen.judul}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                {segmen.keterangan}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
