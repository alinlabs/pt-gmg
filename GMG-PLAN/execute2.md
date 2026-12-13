# EXECUTE 2 — FONDASI PROYEK DAN DESIGN SYSTEM GLOBAL

## Baca

`main.md`, `guide.md`, `architecture.md`, `design-system.md`, `testing-and-acceptance.md`, `references.md`, serta hasil Execute 1.

## Tujuan

Menyiapkan fondasi yang benar, struktur folder, konfigurasi, token desain, tema, dan komponen inti. Jangan membangun seluruh halaman publik/admin pada tahap ini.

## Tugas

1. Implementasikan keputusan stack Execute 1. Jika memakai React Router Framework Mode, konfigurasikan SSR, app directory sesuai struktur final, route config minimal, dan error handling root. Gunakan dokumentasi versi saat ini.
2. Buat struktur direktori yang disepakati dengan nama Bahasa Indonesia seperti `src/pages/public/beranda`, `src/pages/admin`, `src/components/ui`, `src/components/layout`, `src/components/shared`, serta lapisan data sementara `src/data/` (berkas `.json` + loader/schema `.ts`) dan `src/services/` (antarmuka *repository* asinkron yang siap dimigrasi ke Cloudflare D1 & R2).
3. Atur TypeScript strict (termasuk `resolveJsonModule` jika dipakai), path alias, lint, formatter, scripts, dan test setup yang masuk akal. Jangan menambah tools berlebihan.
4. Implementasikan Inter/Inter variable sesuai lisensi dan performa. Optimalkan loading font.
5. Buat semantic design tokens untuk light/dark. Gunakan warna gold sebagai aksen dengan palet netral tenang.
6. Buat theme provider/toggle dengan SSR-safe behavior dan tanpa flash yang mengganggu.
7. Buat komponen inti: Button, Container, SectionHeading, Input, Textarea, Select, Checkbox, Dialog/Modal, Card, Skeleton, EmptyState, ErrorState, Toast/Alert jika dibutuhkan.
8. Buat header/footer/layout dasar sebagai komponen global. Jangan menambahkan data kontak yang belum ada.
9. Terapkan focus styles, semantic HTML, keyboard interaction, reduced motion, dan responsive baseline.
10. Buat halaman test/dev untuk memastikan design system, tetapi jangan memasukkan showcase ke navigasi production.
11. Buat `.env.example` dengan key names dan placeholder kosong (termasuk `DATA_SOURCE_MODE=json` dan placeholder Cloudflare D1/R2); jangan membuat file `.env` berisi secret.
12. Perbarui setup docs dan status proyek.

## Validasi

- install sesuai package manager project;
- typecheck;
- lint;
- unit/component tests;
- build SSR;
- cek toggle tema, button, input, modal dan mobile nav via browser test non-visual (DOM snapshot / `eval` / E2E);
- cek viewport 360/390/768/1280/1440 dan dua tema melalui source code dan evaluasi DOM/overflow (`scrollWidth <= clientWidth`), **tanpa mengambil screenshot atau gambar**.

## Gerbang

Fondasi berhasil build; komponen global reusable; token tema tunggal; route structure tidak konflik; tidak ada placeholder palsu pada UI publik.
