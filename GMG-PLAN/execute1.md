# EXECUTE 1 — ANALISIS REPOSITORY, VALIDASI KEBUTUHAN, DAN BASELINE

## Instruksi kepada Gemini

Baca penuh `main.md`, `guide.md`, `architecture.md`, `design-system.md`, `content-strategy.md`, `admin-panel.md`, `security-and-privacy.md`, `seo-and-news.md`, `testing-and-acceptance.md`, dan `references.md`.

### Tujuan

Melakukan audit menyeluruh terhadap kondisi awal sebelum implementasi. Tahap ini tidak boleh melakukan redesign atau rewrite besar. Jangan mengubah file aplikasi kecuali membuat dokumentasi audit/status yang diperlukan.

### Tugas

1. Inventarisasi semua direktori/file, framework, package manager, lockfile, script, runtime, route, database, auth, CSS system, test, CI, dan deployment.
2. Periksa apakah repository kosong, proyek awal, atau proyek existing. Jangan mengasumsikan.
3. Identifikasi pola UI yang sudah ada, komponen reusable, design tokens, halaman, duplikasi, technical debt, dan risiko.
4. Verifikasi dokumentasi terkini untuk React Router Framework Mode, deployment SSR, styling, serta kompatibilitas target **Cloudflare D1** (database) dan **Cloudflare R2** (object storage).
5. Evaluasi kesesuaian target `src/pages/public/...`, `src/pages/admin/...`, dan `src/components/`. Bila menggunakan React Router Framework Mode, periksa konfigurasi `appDirectory: "src"` dan cara route config merujuk ke modul halaman. Jangan membuat path yang tidak valid.
6. Buat keputusan arsitektur awal: pertahankan stack existing atau baseline rekomendasi, serta tetapkan desain lapisan data sementara berbasis **JSON statis (`.json`) yang didukung modul TypeScript (`.ts`)** agar mudah dimigrasi ke **Cloudflare D1 & R2**. Berikan alasan, alternatif, biaya migrasi, risiko, dan implikasi SEO/admin.
7. Buat sitemap/route map rinci, daftar modul admin, rancangan data tingkat tinggi (termasuk kontrak JSON+TS sementara vs skema D1/R2), dan dependency shortlist.
8. Buat daftar materi bisnis yang belum tersedia: logo resmi, kontak, legal, portfolio, mitra, dan lain-lain. Jangan isi dengan data rekaan.
9. Tentukan baseline test yang dapat dijalankan sekarang. Jalankan hanya perintah aman dan tidak destruktif.
10. Buat `docs/audit-awal.md`, `docs/keputusan-arsitektur.md`, `docs/daftar-kebutuhan-konten.md`, dan `docs/status-proyek.md`.

### Batasan

- Jangan melakukan install dependency atau migrasi database pada tahap ini.
- Jangan menghapus file atau konfigurasi existing.
- Jangan menyatakan kompatibilitas yang belum diverifikasi.
- Jangan meminta ulang informasi yang sudah ada di paket.
- Jangan mengambil screenshot atau capture gambar; lakukan audit dan baseline check hanya dari source code dan perintah CLI aman.

### Gerbang penerimaan

- Struktur existing terdokumentasi.
- Stack dan arsitektur dipilih dengan alasan berbasis bukti.
- Risiko utama, informasi yang kurang, dan keputusan host admin dijelaskan.
- Perintah baseline dan hasilnya dicatat.
- Dokumen audit/status tersedia.

Akhiri dengan laporan sesuai `guide.md`. Bila ada hal yang menghalangi keputusan, tandai dan pilih asumsi aman untuk melanjutkan ke tahap fondasi; jangan berhenti hanya untuk pertanyaan yang tidak kritis.
