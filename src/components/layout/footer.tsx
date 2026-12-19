import { Link } from 'react-router';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Container } from '@/components/ui/container';
import type { PengaturanSitus } from '@/types/domain';

export interface FooterProps {
  situs: PengaturanSitus;
}

export function Footer({ situs }: FooterProps) {
  const hasVerifiedContact =
    situs.kontakPublikTersedia &&
    Boolean(
      situs.emailResmi || situs.teleponResmi || situs.alamatKantorResmi,
    );

  return (
    <footer className="border-t border-[var(--warna-border)] bg-[var(--warna-permukaan)] py-12">
      <Container>
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="sm" />
              <p className="text-sm font-semibold text-[var(--warna-teks-utama)]">
                {situs.namaResmi}
              </p>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[var(--warna-teks-sekunder)]">
              {situs.ringkasanPerusahaan}
            </p>
            <p className="tabular-nums text-xs text-[var(--warna-teks-muted)]">
              Berdiri {situs.tahunBerdiri} · {situs.kotaBerdiri} ·{' '}
              {situs.domainUtama}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                Perusahaan
              </p>
              <ul className="space-y-2 text-xs text-[var(--warna-teks-sekunder)]">
                <li>
                  <Link to="/" className="hover:text-[var(--warna-teks-utama)]">
                    Beranda
                  </Link>
                </li>
                <li>
                  <Link
                    to="/katalog-solusi"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Solusi &amp; Divisi
                  </Link>
                </li>
                <li>
                  <Link
                    to="/layanan"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Layanan Kami
                  </Link>
                </li>
                <li>
                  <Link
                    to="/tentang"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Tentang GMG
                  </Link>
                </li>
                <li>
                  <Link
                    to="/berita"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Berita
                  </Link>
                </li>
                <li>
                  <Link
                    to="/hubungi-kami"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Hubungi Kami
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                Divisi &amp; Pilar Layanan
              </p>
              <ul className="space-y-2 text-xs text-[var(--warna-teks-sekunder)]">
                <li>
                  <Link
                    to="/katalog-solusi"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    GMG Technology (IT &amp; Software)
                  </Link>
                </li>
                <li>
                  <Link
                    to="/katalog-solusi"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    RuangKarya by GMG (Interior &amp; Signage)
                  </Link>
                </li>
                <li>
                  <Link
                    to="/layanan#sales-marketing"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Sales &amp; Marketing
                  </Link>
                </li>
                <li>
                  <Link
                    to="/layanan#software-ai-automation"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Software &amp; AI Automation
                  </Link>
                </li>
                <li>
                  <Link
                    to="/layanan#oem-white-label-tkdn"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    OEM, White Label &amp; TKDN
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                Informasi Legal
              </p>
              <ul className="space-y-2 text-xs text-[var(--warna-teks-sekunder)]">
                <li>
                  <Link
                    to="/kebijakan-privasi"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Kebijakan Privasi
                  </Link>
                </li>
                <li>
                  <Link
                    to="/syarat-ketentuan"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Syarat &amp; Ketentuan
                  </Link>
                </li>
                <li>
                  <Link
                    to="/admin/login"
                    rel="nofollow"
                    className="hover:text-[var(--warna-teks-utama)]"
                  >
                    Portal Tim Internal
                  </Link>
                </li>
              </ul>

              {hasVerifiedContact && (
                <div className="pt-3">
                  <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                    Kontak Resmi
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-[var(--warna-teks-sekunder)]">
                    {situs.emailResmi && <li>{situs.emailResmi}</li>}
                    {situs.teleponResmi && <li>{situs.teleponResmi}</li>}
                    {situs.alamatKantorResmi && <li>{situs.alamatKantorResmi}</li>}
                  </ul>
                </div>
              )}

              {situs.tautanSosial.length > 0 && (
                <div className="pt-3">
                  <p className="text-xs font-semibold text-[var(--warna-teks-utama)]">
                    Kanal Resmi
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-[var(--warna-teks-sekunder)]">
                    {situs.tautanSosial.map((item) => (
                      <li key={item.url}>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[var(--warna-teks-utama)]"
                        >
                          {item.platform}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[var(--warna-border)] pt-6 text-xs text-[var(--warna-teks-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums">
            &copy; {situs.tahunBerdiri}&ndash;2026 {situs.namaResmi} (
            {situs.namaSingkat}). Seluruh hak cipta dilindungi.
          </p>
          <p>
            {situs.kotaBerdiri} · {situs.domainUtama}
          </p>
        </div>
      </Container>
    </footer>
  );
}
