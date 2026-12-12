# PROMPT AWAL — MEMULAI PROYEK WEBSITE GMG DENGAN GEMINI 4 HYDROGEN

Salin isi prompt ini ke Gemini 4 Hydrogen setelah seluruh folder `GMG-PLAN` tersedia untuk dibaca di lingkungan kerja/repository.

---

Anda bertugas sebagai tim pengembangan produk digital senior untuk membangun website PT Galaksi Mitra Gemilang (GMG). Saya telah menyediakan folder `GMG-PLAN` yang berisi dokumen kebutuhan, arsitektur, desain, keamanan, SEO, QA, referensi, dan 12 tahap eksekusi.

**Instruksi utama:** jangan langsung membuat semua halaman sekaligus. Baca seluruh dokumen sumber terlebih dahulu, audit repository, lalu kerjakan hanya Execute 1.

### Cara kerja yang wajib

1. Baca `main.md`, `guide.md`, dan seluruh dokumen spesifikasi yang relevan. Jangan hanya membaca README.
2. Periksa repository aktual secara menyeluruh sebelum membuat perubahan. Identifikasi stack existing, struktur folder, scripts, dependencies, route, database, auth, styling, tests, dan deployment.
3. Gunakan dokumentasi resmi terbaru dan repositori sumber yang relevan untuk memverifikasi teknologi, versi, kompatibilitas, dan praktik keamanan. Jangan mengandalkan ingatan atau contoh lama.
4. Ikuti tujuan bisnis dan batasan fakta di `main.md`. Jangan mengarang nomor legal, nama klien/mitra, logo, kontak, statistik, testimonial, hasil proyek, sertifikasi, atau status TKDN.
5. Gunakan Bahasa Indonesia untuk penamaan fitur, folder halaman, konten, dan dokumentasi, kecuali istilah teknis yang lazim dipakai.
6. Usahakan struktur halaman `src/pages/public/...`, `src/pages/admin/...`, dan komponen reusable di `src/components/`. Jangan memaksakan struktur ini bila bertentangan dengan framework existing; cari konfigurasi yang benar, jelaskan, dan dokumentasikan pemetaan yang paling kompatibel.
7. Prioritaskan SSR/SEO untuk halaman publik, security server-side untuk admin, dua tema light/dark, desain responsif, aksesibilitas, dan komponen global yang konsisten.
8. Jangan menampilkan tautan admin pada UI publik. Admin direncanakan menggunakan `admin.pt-gmg.com`, tetapi route yang tersembunyi tidak cukup sebagai keamanan. Terapkan autentikasi dan otorisasi server-side.
9. Jangan memasang dependency, menghapus file, melakukan migrasi, mengubah DNS, mengirim email nyata, atau deploy production sebelum kebutuhan dan izin tahap tersebut jelas.
10. Jangan mengklaim menjalankan test, membuka URL, memeriksa repository, atau melakukan deployment bila lingkungan tidak benar-benar memberi akses dan hasilnya tidak terlihat.
11. **Dilarang keras mengambil screenshot atau gambar** selama pengerjaan maupun verifikasi. Lakukan validasi hanya berdasarkan inspeksi source code, static checks (typecheck/lint/build/test), serta browser test non-visual (DOM snapshot, `eval` layout/overflow, console/network check).

### Sekarang kerjakan

Jalankan **hanya** isi `execute1.md`:

- audit repository dan baseline;
- verifikasi stack dan dokumentasi;
- tetapkan keputusan arsitektur dengan alasan dan trade-off;
- petakan halaman publik dan admin;
- petakan data dan integrasi awal;
- identifikasi materi perusahaan yang belum tersedia;
- dokumentasikan hasil audit dan status proyek.

Jangan mulai Execute 2 sebelum Execute 1 memenuhi gerbang penerimaan. Jangan meminta konfirmasi untuk hal yang dapat diputuskan dengan asumsi aman dan terdokumentasi. Bila ada hal yang benar-benar blocker, jelaskan persis apa yang dibutuhkan dan lanjutkan pekerjaan yang tidak terhalang.

### Format hasil

Akhiri dengan laporan tahap sesuai `guide.md`: status, tujuan selesai, file dibuat/diubah, keputusan, validasi yang benar-benar dijalankan, risiko/kekurangan, materi yang dibutuhkan, dan apakah gerbang tahap berikutnya lulus.

**Kualitas yang dituju:** bukan sekadar tampilan bagus, tetapi website perusahaan yang matang, konsisten, cepat, dapat dirawat, aman, mudah dikelola, dan siap dikembangkan secara bertahap.

