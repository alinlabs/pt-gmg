# EXECUTE 12 — FINAL AUDIT, SERAH TERIMA, DAN CHECKLIST GO-LIVE

## Baca

Semua dokumen paket, `docs/status-proyek.md`, `docs/laporan-qa.md`, `docs/laporan-keamanan.md`, `docs/keputusan-arsitektur.md`, dan hasil tahapan 1–11.

## Tujuan

Memastikan seluruh ruang lingkup terpenuhi, dokumentasi bisa dipakai tim, serta status production dan item yang membutuhkan pemilik perusahaan dinyatakan dengan jujur.

## Tugas

1. Cocokkan implementasi terhadap setiap item `main.md` dan acceptance matrix.
2. Periksa semua navigasi, halaman, form, admin flows, dua tema, responsive states, SEO dan legal links melalui automated test, source code, dan browser test non-visual tanpa mengambil screenshot atau gambar.
3. Pastikan tidak ada data fiktif, kontak placeholder aktif, partner logo tanpa izin, portfolio palsu, sample data di production, atau klaim legal/TKDN yang menyesatkan.
4. Pastikan admin tidak muncul pada public UI/sitemap, namun tetap terlindungi dengan server-side authorization.
5. Pastikan migrations, seed dev-only, environment variables, setup, backup, deploy, rollback, dan admin bootstrap didokumentasikan.
6. Buat `README.md` project final dengan setup lokal, scripts, struktur folder, konfigurasi provider, migration, testing, deployment, dan troubleshooting.
7. Buat `docs/serah-terima.md` berisi arsitektur final, route map, daftar fitur, test evidence, kebutuhan kredensial/provider (nama variable saja), daftar materi perusahaan yang masih dibutuhkan, dan known limitations.
8. Buat go-live checklist yang membutuhkan persetujuan pemilik: dokumen legal disahkan, kontak benar, logo/portfolio diizinkan, privacy reviewed, email provider, domain DNS, Search Console, dan admin users.
9. Jalankan full test dan production build terakhir.
10. Berikan status akhir: READY FOR OWNER REVIEW / READY FOR PRODUCTION APPROVAL / BLOCKED. Jangan pernah mengklaim live jika belum ada deployment production yang benar-benar diverifikasi.

## Gerbang akhir

Semua fitur yang disepakati telah diimplementasikan dan dites atau kekurangan diberi status yang jelas. Pemilik dapat mengambil alih proyek tanpa bergantung pada asumsi tersembunyi Gemini.
