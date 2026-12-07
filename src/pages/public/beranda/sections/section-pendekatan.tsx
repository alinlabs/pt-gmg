import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

const LANGKAH_KERJA = [
  {
    nomor: '01',
    judul: 'Memahami Kebutuhan',
    deskripsi:
      'Diskusi awal untuk memetakan konteks organisasi, sasaran bisnis, kendala operasional, dan prasyarat teknis atau komersial.',
  },
  {
    nomor: '02',
    judul: 'Menyusun Ruang Lingkup',
    deskripsi:
      'Merumuskan opsi solusi yang realistis beserta batasan cakupan pekerjaan, kebutuhan sumber daya, dan alur koordinasi.',
  },
  {
    nomor: '03',
    judul: 'Koordinasi & Implementasi',
    deskripsi:
      'Menghubungkan tenaga kerja, tim digital, pengembang sistem, atau mitra pabrikan sesuai rencana pelaksanaan yang disepakati.',
  },
  {
    nomor: '04',
    judul: 'Tinjauan & Tindak Lanjut',
    deskripsi:
      'Evaluasi berkala atas perkembangan implementasi untuk penyesuaian operasional dan kelanjutan kerja sama.',
  },
];

export function SectionPendekatan() {
  return (
    <section
      aria-labelledby="pendekatan-judul"
      className="border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] py-16 sm:py-20"
    >
      <Container>
        <SectionHeading
          id="pendekatan-judul"
          as="h2"
          eyebrow="Cara Kerja GMG"
          title="Pendekatan Terstruktur dari Pemetaan hingga Implementasi"
          description="Setiap kolaborasi diawali dengan pemahaman kebutuhan yang jelas agar solusi yang dijalankan tepat guna dan mudah dievaluasi."
        />

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {LANGKAH_KERJA.map((langkah) => (
            <div
              key={langkah.nomor}
              className="rounded-lg border border-[var(--warna-border)] bg-[var(--warna-latar)] p-6"
            >
              <p className="tabular-nums text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                {langkah.nomor}
              </p>
              <h3 className="mt-2 text-base font-semibold text-[var(--warna-teks-utama)]">
                {langkah.judul}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--warna-teks-sekunder)]">
                {langkah.deskripsi}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
