import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { buildConsultationPath } from '@/lib/validasi/layanan-query';
import type { Layanan } from '@/types/domain';

export interface LayananPillarSectionProps {
  item: Layanan;
}

export function LayananPillarSection({ item }: LayananPillarSectionProps) {
  const isSoftware = item.slug === 'software-ai-automation';
  const isOem = item.slug === 'oem-white-label-tkdn';

  return (
    <section
      id={item.slug}
      aria-labelledby={`layanan-${item.slug}`}
      className="scroll-mt-24 rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan)] p-6 shadow-[var(--bayangan-halus)] sm:p-8"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="tabular-nums text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
            Pilar {String(item.urutan).padStart(2, '0')}
          </p>
          <h2
            id={`layanan-${item.slug}`}
            className="mt-1.5 text-xl font-semibold text-[var(--warna-teks-utama)] sm:text-2xl"
          >
            {item.nama}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--warna-teks-sekunder)] sm:text-base">
            {item.ringkasan}
          </p>

          <div className="mt-5 rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4">
            <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
              Konteks Kebutuhan
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
              {item.konteksKebutuhan}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to={`/layanan/${item.slug}`}
              className={buttonVariants({
                variant: 'primary',
                size: 'sm',
                className: 'group',
              })}
            >
              Lihat Detail {item.nama}
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              to={buildConsultationPath(item.slug)}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              Konsultasikan Layanan
            </Link>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-7">
          {item.fiturSpesifik && item.fiturSpesifik.length > 0 && (
            <div>
              <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
                {isOem
                  ? 'Fokus Produk & Fasilitasi'
                  : 'Fitur & Cakupan Spesifik'}
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                {item.fiturSpesifik.map((fitur) => (
                  <div
                    key={fitur.judul}
                    className="flex flex-col justify-between rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-4"
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                        {fitur.judul}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                        {fitur.deskripsi}
                      </p>
                    </div>
                    {fitur.saluran && fitur.saluran.length > 0 && (
                      <p className="mt-3 border-t border-[var(--warna-border)] pt-2.5 text-[11px] font-medium text-[var(--warna-teks-muted)]">
                        {fitur.saluran.join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {isSoftware ? (
            <div className="border-t border-[var(--warna-border)] pt-5">
              <p className="text-xs font-semibold tracking-wider text-[var(--warna-teks-utama)]">
                Tahapan Pelaksanaan
              </p>
              <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {item.alurKerja.map((step) => (
                  <li
                    key={step.langkah}
                    className="rounded-md border border-[var(--warna-border)] bg-[var(--warna-latar)] p-3.5"
                  >
                    <p className="tabular-nums text-[11px] font-semibold text-[var(--warna-aksen-emas)]">
                      {step.langkah} · {step.judul}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                      {step.deskripsi}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 border-t border-[var(--warna-border)] pt-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                  Organisasi yang Dilayani
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                  {item.sasaranOrganisasi.map((sasaran) => (
                    <li key={sasaran} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-[var(--warna-aksen-emas)]"
                        aria-hidden="true"
                      />
                      <span>{sasaran}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                  Keluaran Realistis
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
                  {item.keluaranRealistis.map((hasil) => (
                    <li key={hasil} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-[var(--warna-aksen-emas)]"
                        aria-hidden="true"
                      />
                      <span>{hasil}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {item.catatanLingkup && (
            <div
              role="note"
              className="rounded-md border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan-sekunder)] px-4 py-3 text-xs leading-relaxed text-[var(--warna-teks-utama)]"
            >
              <span className="font-semibold">Batas Peran Resmi: </span>
              <span className="text-[var(--warna-teks-sekunder)]">
                {item.catatanLingkup}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
