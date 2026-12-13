import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { Container } from '@/components/ui/container';
import { ExpandableText } from '@/components/ui/disclosure';
import { cn } from '@/lib/utilitas/cn';
import type { PengaturanSitus } from '@/types/domain';

export interface SectionKepercayaanProps {
  situs: PengaturanSitus;
}

const SEGMEN_KEMITRAAN = [
  {
    id: 'manufaktur',
    judul: 'Manufaktur & Produsen',
    ringkas: 'Koordinasi OEM/White Label & persiapan administrasi TKDN.',
    keterangan:
      'Menghubungkan lini produksi pabrikan dengan pemilik merek lokal, termasuk pendampingan persiapan dokumen dan administrasi terkait proses TKDN bersama otoritas berwenang.',
  },
  {
    id: 'distributor',
    judul: 'Distributor & Perdagangan',
    ringkas: 'Tenaga penjualan lapangan & kampanye digital terarah.',
    keterangan:
      'Penyediaan tim direct sales sesuai kompetensi industri yang dipadukan dengan pengelolaan konten media sosial dan iklan berbayar untuk memperluas jangkauan pasar.',
  },
  {
    id: 'umkm-startup',
    judul: 'UMKM & Startup',
    ringkas: 'Digitalisasi alur kerja, website & akuisisi kanal sosial.',
    keterangan:
      'Pendampingan bertahap dalam membangun website perusahaan, aplikasi operasional web kustom, serta pengelolaan kanal TikTok, Instagram, dan Meta/Google Ads.',
  },
  {
    id: 'korporasi-pemerintah',
    judul: 'Korporasi & Sektor Institusi',
    ringkas: 'Pengadaan sumber daya & sistem sesuai tata kelola.',
    keterangan:
      'Dukungan pengadaan tenaga profesional, sistem perangkat lunak kustom, dan fasilitasi produk perangkat keras PC All-in-One serta Interactive Flat Panel (IFP).',
  },
];

export function SectionKepercayaan({ situs }: SectionKepercayaanProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <section
      aria-labelledby="kepercayaan-judul"
      className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] py-12 sm:py-16"
    >
      <Container>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
              Rekam Jejak Sejak {situs.tahunBerdiri}
            </p>
            <h2
              id="kepercayaan-judul"
              className="text-[clamp(1.5rem,2.6vw,2.125rem)] font-semibold leading-[1.24] text-[var(--warna-teks-utama)]"
            >
              Dibangun di Jakarta Melalui Kemitraan Lintas Industri
            </h2>
            <ExpandableText
              textClassName="text-sm leading-relaxed text-[var(--warna-teks-sekunder)] sm:text-base"
              summary="Berdiri sejak 2021, GMG bermitra lintas industri di lingkup nasional maupun internasional untuk sektor swasta hingga institusi."
              text="Sejak didirikan pada tahun 2021 di Jakarta, GMG tumbuh bersama jaringan mitra dari pabrikan hingga distributor pada lingkup nasional maupun internasional untuk mendukung kebutuhan sektor swasta, UMKM/startup, serta pengadaan sektor pemerintahan."
              expandLabel="Lihat selengkapnya"
              collapseLabel="Ringkas"
            />
          </div>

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

        <div className="mt-8 grid grid-cols-1 gap-4 border-t border-[var(--warna-border)] pt-7 sm:grid-cols-2 lg:grid-cols-4">
          {SEGMEN_KEMITRAAN.map((segmen) => {
            const isOpen = expandedId === segmen.id;
            return (
              <div
                key={segmen.id}
                className="flex flex-col justify-between rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4 transition-colors hover:border-[var(--warna-border-kuat)]"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                    {segmen.judul}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                    {segmen.ringkas}
                  </p>
                  {isOpen && (
                    <p className="gmg-panel-reveal mt-2.5 border-t border-[var(--warna-border)] pt-2.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {segmen.keterangan}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpandedId((prev) =>
                      prev === segmen.id ? null : segmen.id,
                    )
                  }
                  className="mt-3 inline-flex min-h-8 items-center gap-1 self-start text-xs font-semibold text-[var(--warna-aksen-emas)] hover:underline cursor-pointer"
                >
                  <span>{isOpen ? 'Tutup rincian' : 'Lihat selengkapnya'}</span>
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-150',
                      isOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
