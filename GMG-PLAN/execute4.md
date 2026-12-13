# EXECUTE 4 — LAYANAN KAMI, DETAIL LAYANAN, DAN PORTOFOLIO

## Baca

`main.md`, `guide.md`, `architecture.md`, `design-system.md`, `content-strategy.md`, `testing-and-acceptance.md`.

## Tujuan

Membuat halaman Layanan Kami yang menjelaskan tiga pilar (dengan fitur spesifik terstruktur di dalamnya), ditambah detail layanan dan portofolio terstruktur.

## Tugas

1. Buat halaman `/layanan` dengan tiga pilar: Sales & Marketing (mencakup fitur spesifik Direct Sales, pengelolaan media sosial, dan kampanye iklan digital); Software & AI Automation; OEM, White Label & TKDN.
2. Untuk setiap layanan jelaskan konteks kebutuhan, lingkup, proses, manfaat realistis, dan CTA konsultasi. Jangan mengklaim hasil pasti.
3. Tambahkan subhalaman detail layanan bila memperkuat intent dan konten SEO. Pastikan internal linking dan breadcrumb konsisten.
4. Rancang komponen kartu/section layanan reusable, tetapi beri komposisi visual bervariasi sesuai konteks.
5. Implementasikan data layanan & portofolio sementara menggunakan berkas statis `.json` (`src/data/`) yang didukung modul `.ts` (tipe, validasi skema, dan repository service) sehingga siap dihubungkan ke Cloudflare D1 dan aset R2. Data demo harus jelas berstatus seed/demo dan tidak boleh tampil di production.
6. Hanya publikasikan studi kasus yang punya materi/izin. Bila belum ada, berikan empty state elegan atau sembunyikan daftar publik.
7. Sediakan detail portofolio opsional dengan SEO metadata, gambar legal, dan hasil terverifikasi.
8. Pada layanan OEM/TKDN, tegas membedakan bantuan koordinasi GMG dari kewenangan penilaian/sertifikasi resmi.
9. Hubungkan CTA ke form kontak dengan layanan terpilih melalui query/state yang tervalidasi, bukan input yang tak terlihat.

## Validasi

- Setiap layanan dapat dijangkau dari Beranda dan halaman Layanan.
- Detail layanan memiliki metadata unik.
- Tidak ada konten rekaan yang diklaim sebagai proyek.
- Mobile/desktop dan light/dark diperiksa via source code dan browser test non-visual (DOM snapshot/`eval`), tanpa mengambil screenshot atau gambar.
- CTA mengisi konteks form secara aman dan terlihat.

## Gerbang

Tiga layanan lengkap secara informasi beserta fitur spesifik di dalamnya, konsisten, mudah dipahami, dan tidak menyesatkan. Portofolio hanya menampilkan konten yang berizin.
