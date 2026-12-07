# GMG-PLAN — Paket Perencanaan & Eksekusi Website PT Galaksi Mitra Gemilang

**Tujuan:** menjadi paket instruksi utama bagi Gemini 4 Hydrogen untuk menganalisis, membangun, menguji, dan menyiapkan website perusahaan secara bertahap.

## Mulai dari sini

1. Buka proyek/repository website GMG di lingkungan coding yang dapat membaca dan mengubah file serta menjalankan terminal.
2. Ekstrak folder `GMG-PLAN` ke root repository atau sediakan folder ini agar bisa dibaca oleh Gemini.
3. Berikan `main.md` dan `guide.md` sebagai instruksi utama.
4. Salin `PROMPT-AWAL-GEMINI.md` ke Gemini untuk memulai.
5. Jalankan `execute1.md` terlebih dahulu. Setelah gerbang tahap 1 lulus, lanjutkan `execute2.md` sampai `execute12.md` secara berurutan.
6. Satu tahap = satu ruang lingkup pekerjaan. Jangan meminta Gemini mengerjakan semua tahap sekaligus.

## Isi paket

| Berkas | Kegunaan |
|---|---|
| `PROMPT-AWAL-GEMINI.md` | Prompt siap salin untuk memulai Gemini dan mengarahkan Execute 1 |
| `main.md` | Brief produk, tujuan bisnis, batasan, ruang lingkup, dan hasil akhir |
| `guide.md` | Protokol kerja Gemini, aturan eksekusi bertahap, dan format laporan |
| `architecture.md` | Keputusan arsitektur, rancangan folder, routing, data, dan deployment |
| `design-system.md` | Arah visual, token desain, komponen global, interaksi, dan responsive rules |
| `content-strategy.md` | Narasi perusahaan, struktur halaman, portofolio, editorial, dan batas fakta |
| `admin-panel.md` | Lingkup admin, peran, alur kerja CMS, dan keamanan akses |
| `security-and-privacy.md` | Persyaratan keamanan, data pribadi, dan perlindungan formulir |
| `seo-and-news.md` | SEO teknis, schema, indeksasi, editorial berita, dan sitemap |
| `testing-and-acceptance.md` | Checklist mutu, kriteria selesai, dan pengujian lintas perangkat |
| `references.md` | Dokumentasi resmi, repositori referensi, serta cara memanfaatkannya |
| `execute1.md`–`execute12.md` | Prompt pelaksanaan yang dijalankan berurutan |

## Prinsip penting

- Paket ini **bukan** bukti bahwa website sudah dibuat. Ini adalah spesifikasi dan prompt untuk membangun website di repository milik pengguna.
- Isi legal, nomor izin, kontak, alamat kantor lengkap, logo mitra, testimonial, angka kinerja, dan portofolio spesifik harus berasal dari materi resmi yang diberikan perusahaan. Jangan direka.
- Gunakan environment preview sampai pemilik proyek menyetujui production. Jangan mengubah DNS/domain atau menampilkan data sensitif tanpa izin.
- Domain target: `pt-gmg.com`. Subdomain admin yang direncanakan: `admin.pt-gmg.com`; verifikasi ketersediaan dan konfigurasi aktual sebelum deployment.
- Nama singkat: **GMG** atau **Galaksi Mitra Gemilang**.

## Status versi paket

Dipersiapkan pada 7 Desember 2026. Teknologi web berubah cepat. Gemini harus memeriksa dokumentasi resmi, versi package, kompatibilitas, dan advisori keamanan terbaru saat eksekusi, bukan menganggap daftar ini sebagai versi package yang harus dipasang secara buta.
