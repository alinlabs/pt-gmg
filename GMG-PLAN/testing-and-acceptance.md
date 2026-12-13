# QUALITY GATES & ACCEPTANCE TESTING

## 1. Gate umum per tahap

Setiap tahap dinyatakan lulus bila:

- tujuan tahap benar-benar diimplementasikan;
- tidak ada error typecheck/lint/build yang baru dan belum dijelaskan;
- test yang relevan lulus;
- tidak ada secret di source atau output publik;
- perubahan terorganisir dan terdokumentasi;
- halaman/flow penting dicoba melalui test otomatis atau browser test non-visual (tanpa mengambil screenshot/gambar);
- catatan kekurangan dan data yang belum diberikan jelas.

**Aturan metode pengujian wajib:** seluruh verifikasi UI, responsivitas, dan alur pengguna wajib dilakukan melalui analisis source code, unit/integration test, E2E test, SSR HTML check, dan browser test non-visual (accessibility/DOM snapshot, `eval` ukuran/overflow/computed styles, pemeriksaan console & network). **Dilarang mengambil screenshot (`.png`/`.jpg`), merekam video layar, atau menghasilkan capture gambar dalam proses pengujian maupun pelaporan.**

## 2. Fungsional publik

- Navigasi semua halaman bekerja.
- CTA mengarah ke tujuan yang benar.
- Menu mobile membuka/menutup, tidak membuat body terkunci permanen.
- Theme toggle bekerja setelah refresh dan tidak menyebabkan flash mencolok.
- Empat kartu/section layanan mengarah ke konten yang tepat.
- Berita list, kategori, pagination, dan detail berfungsi.
- Portofolio hanya menampilkan published/approved.
- Form kontak validasi, submit, sukses, gagal, dan spam handling.
- Halaman legal dapat dibuka dari footer.
- 404 dan slug tidak ditemukan tertangani.

## 3. Responsive dan visual (berbasis source code & DOM/computed check)

Uji viewport 360, 390, 768, 1024, 1280, dan 1440 px atau ukuran ekuivalen melalui CSS/source-code review dan browser test non-visual (`resize` + `eval` `scrollWidth <= clientWidth`, bounding rect, serta DOM snapshot — **tanpa mengambil screenshot/gambar**).

Periksa:
- tidak ada horizontal overflow tidak sengaja;
- tidak ada teks atau button terpotong;
- menu mobile tidak menghalangi CTA/form;
- grid dan gambar memiliki rasio yang baik;
- jarak dan container konsisten;
- tidak ada layout shift besar;
- light dan dark mode terlihat dirancang;
- shimmer/ticker/reveal tidak menghalangi baca.

## 4. Aksesibilitas

- Keyboard dapat mencapai semua kontrol.
- Focus state jelas.
- Dialog menangani focus trap, Escape, dan restore focus.
- Input memiliki label nyata.
- Error form terhubung ke field.
- Contrast memadai.
- Gambar informatif punya alt, dekoratif punya alt kosong.
- Heading tidak lompat secara tidak logis.
- Reduced motion dihormati.
- Status tidak dibedakan dengan warna saja.

## 5. SEO

- Setiap halaman public punya title/description unik.
- Canonical benar.
- SSR mengirim konten penting dan metadata.
- Sitemap hanya berisi URL canonical public yang published.
- robots.txt tidak memblokir halaman yang seharusnya diindeks.
- Admin/draft/preview diberi noindex dan aksesnya tetap diproteksi.
- Structured data valid, sesuai konten tampilan, dan tidak membuat klaim palsu.
- OG image dan sosial metadata diuji.
- Link internal dan external valid.

## 6. Keamanan

- Anonymous tidak bisa membuka admin data.
- Editor tidak dapat melakukan aksi super admin.
- Server memvalidasi setiap mutasi.
- Uji otorisasi server-side & query Cloudflare D1 mencakup allowed dan denied cases per role (serta validasi kontrak adapter JSON+TS sebelum migrasi).
- Secret (token D1, R2 secret key, session secret) tidak ada di JS bundle/network response/log publik.
- Contact form punya server validation dan rate limiting.
- Output pesan aman dari XSS.
- Upload membatasi tipe/ukuran dan bucket privat Cloudflare R2 tidak dapat diakses publik.
- Header/cookie/cache ditinjau.
- Tidak ada data pribadi dalam sitemap atau public response.

## 7. Performa

- Ukuran gambar responsif dan terkompresi.
- Font tidak memblokir render berlebihan.
- Bundle tidak memuat dependency tak terpakai.
- Animasi tidak memicu layout thrashing.
- Lazy-load hanya elemen di bawah fold yang sesuai, jangan menunda hero image penting.
- Ukur Core Web Vitals bila tool tersedia.
- Catat baseline hasil, bukan menulis “cepat” tanpa pengukuran.

## 8. Admin

- Login/logout benar.
- Session protection diuji.
- CRUD berita/portofolio sesuai role.
- Preview dan publish membedakan draft dari public.
- Contact status update berjalan.
- Media library dan private access diuji.
- Search/filter/pagination berfungsi.
- Destructive actions butuh konfirmasi.
- Audit log menyimpan aksi penting.
- Empty/loading/error states ada.

## 9. Deployment

- Preview deployment sukses.
- Environment variables tepat per environment.
- Production secrets tidak tersedia di Preview yang tidak dipercaya.
- Domain canonical dan admin subdomain teruji setelah DNS disiapkan oleh pemilik.
- HTTPS berjalan.
- Redirect host benar.
- Sitemap/robots/canonical memakai domain production setelah siap.
- Rollback dan backup path terdokumentasi.

## 10. Format bukti pengujian

Untuk tiap check, tulis:

- nama test;
- command/URL/viewport (metode non-visual: unit/E2E/DOM snapshot/`eval`);
- hasil aktual;
- status PASS/FAIL/BLOCKED;
- bukti/log ringkas (teks log, output DOM/eval — tanpa melampirkan/mengambil screenshot);
- tindak lanjut.

Jangan tulis PASS jika belum dijalankan.
