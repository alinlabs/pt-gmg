# DESIGN SYSTEM — GMG

## 1. Karakter desain

Arah visual GMG: **modern corporate, precise, calm, confident, technology-enabled**. Tampilan harus terasa rapi, matang, berkelas, dan mudah dipercaya—bukan glamor berlebihan, bukan template startup generik, dan bukan halaman yang penuh ornamen.

Prioritas:

1. Pesan bisnis terbaca cepat.
2. Hierarki visual kuat.
3. Layout konsisten ant halaman.
4. Kontras dan keterbacaan nyaman.
5. Visual produk/pekerjaan relevan dan asli.
6. Motion mendukung orientasi, bukan mengalihkan perhatian.

## 2. Palet arah awal

Gunakan token semantik, bukan menulis hex langsung di setiap komponen. Angka warna di bawah adalah titik awal yang wajib diuji kontras dan disesuaikan lewat implementasi.

### Light

- Background: abu sangat muda/netral hangat, sekitar `#F5F6F7`.
- Surface: `#FFFFFF`.
- Surface secondary: `#ECEFF1`.
- Text primary: charcoal, sekitar `#191C20`.
- Text secondary: abu gelap, sekitar `#5F6872`.
- Border: sekitar `#E1E5E8`.
- Gold accent: muted gold, sekitar `#A98245`.
- Secondary accent opsional: slate/blue-grey yang tenang, hanya bila memperjelas informasi.

### Dark

- Background: graphite, sekitar `#15181C`.
- Surface: sekitar `#1D2228`.
- Surface elevated: sekitar `#252B32`.
- Text primary: `#F3F4F5`.
- Text secondary: sekitar `#A9B0B8`.
- Border: sekitar `#343B43`.
- Gold accent: pale muted gold, sekitar `#C9A96A`.
- Secondary accent opsional: slate/blue-grey dengan saturasi rendah.

Periksa rasio kontras WCAG untuk teks normal, teks besar, ikon kontrol, focus ring, hover, disabled, dan error. Jangan pertahankan hex contoh bila gagal memenuhi kebutuhan kontras.

## 3. Tipografi

- Utama: Inter variable atau Inter yang disajikan secara lokal/teroptimasi.
- Fallback: `ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
- Judul: tegas, bersih, line-height rapat namun tidak sempit.
- Body: nyaman dibaca; jangan terlalu kecil untuk menghemat ruang.
- Deskripsi: gunakan warna sekunder/opacity yang tetap memenuhi kontras.
- Batasi jumlah weight yang dimuat.
- Hindari typography display artistik yang mengurangi kredibilitas atau keterbacaan.

## 4. Token dan konsistensi

Buat token terpusat untuk:

- warna semantic light/dark;
- font family, ukuran, weight, line-height, letter spacing;
- spacing scale;
- container widths dan page gutters;
- radius;
- border;
- shadow/elevation;
- z-index layer;
- transition duration/easing;
- breakpoint.

Gunakan nama semantik seperti `--warna-latar`, `--warna-permukaan`, `--warna-teks-utama`, `--warna-teks-sekunder`, `--warna-aksen-emas`, `--jarak-section`, dan sebagainya. Bila convention package lebih tepat dalam bahasa Inggris, prioritaskan integrasi konsisten dan dokumentasikan.

## 5. Komponen global

Bangun dan standarisasi sesuai kebutuhan:

- `Button`: primary, secondary, outline, text; ukuran konsisten; loading/disabled.
- `Link`: gaya tautan dan focus state konsisten.
- `Container`: max-width dan gutter terstandar.
- `SectionHeading`: eyebrow opsional berupa teks biasa (bukan badge), title, description.
- `Header`: desktop nav, mobile drawer, active route, theme toggle, CTA.
- `Footer`: ringkasan perusahaan, tautan layanan, kebijakan, kanal kontak yang terverifikasi.
- `Modal/Dialog`: focus trap, Escape, klik luar bila sesuai, restore focus.
- `Input`, `Textarea`, `Select`, `Checkbox`: label, hint, error, required.
- `Card`: surface, border, hover/focus yang konsisten.
- `Breadcrumb` bila hierarki perlu.
- `Pagination` untuk listing panjang.
- `Toast/Alert` untuk feedback.
- `Skeleton` untuk loading data.
- `EmptyState` dan `ErrorState`.
- `ThemeProvider/ThemeToggle`.

Gunakan ikon seperlunya dari Lucide atau library terawat lain. Ikon harus punya makna, ukuran konsisten, dan accessible label jika berdiri sendiri.

## 6. Sistem layout

- Gunakan grid responsif dengan max-width yang konsisten.
- Hindari section full-width yang tidak punya alasan.
- Perhatikan alignment ant section dan garis tepi konten.
- Jaga whitespace namun hindari area kosong besar yang tidak memberi nilai.
- Jangan memadatkan teks sampai sulit discan.
- Beranda boleh punya komposisi editorial yang lebih dinamis, sedangkan halaman admin mengutamakan efisiensi kerja.

## 7. Motion dan efek

Gunakan secara selektif:

- reveal/opacity + translate ringan saat elemen masuk viewport;
- shimmer skeleton saat menunggu data, bukan shimmer pada semua elemen;
- hover/focus transition yang cepat dan halus;
- ticker/marquee mitra hanya ketika daftar mitra resmi yang diizinkan tersedia;
- sedikit parallax hanya jika tidak mengganggu dan tidak membebani mobile;
- animated counter hanya untuk data statistik yang benar dan punya sumber.

Aturan wajib:

- dukung `prefers-reduced-motion`;
- jangan membuat animasi berulang yang mengganggu baca;
- jangan mengandalkan animasi untuk menyampaikan informasi penting;
- hentikan ticker saat hover/focus dan pertimbangkan pause controls;
- hindari layout shift;
- jangan memuat library motion besar bila CSS cukup.

## 8. Tema light/dark

- Dua tema harus sama-sama dirancang secara penuh, bukan dark mode hasil invert.
- Default awal boleh mengikuti `prefers-color-scheme`.
- Setelah pengguna memilih, simpan preferensi dengan mekanisme yang aman dan hindari flash tema yang salah.
- Pastikan chart, gambar/logo, border, shadow, form, modal, dropdown, hover, focus dan disabled state cocok di kedua tema.
- Jangan mengubah warna logo/brand tanpa aset resmi.

## 9. Responsive design

Periksa minimal lebar 360, 390, 768, 1024, 1280, dan 1440 px.

- Mobile bukan sekadar desktop yang diperkecil.
- Navigasi mobile punya area sentuh memadai dan tidak menutupi konten.
- Grid berubah logis menjadi satu kolom.
- Judul tidak terpotong dan CTA tetap terlihat.
- Tabel admin mempunyai strategi overflow/stacked layout yang jelas.
- Form dapat digunakan dengan keyboard dan layar sentuh.
- Hindari hover-only controls.
- Pastikan tidak ada horizontal overflow yang tidak direncanakan.

## 10. Anti-pattern yang harus dihindari

- Badge/chip teks di setiap heading.
- Ikon acak di sebelah semua judul.
- Gold sebagai latar hampir seluruh halaman.
- Neon, gradient mencolok, glassmorphism berat, blur berlebihan.
- Semua section memakai layout/card yang sama tanpa variasi.
- Shadow tebal, radius ekstrem, animasi berlebihan.
- Lorem ipsum atau logo mitra rekaan.
- Gambar stock yang tidak berkaitan dengan layanan.
- Banyak angka statistik tanpa sumber.
- Komponen global yang berisi seluruh logika bisnis halaman.

## 11. Proses penerapan visual

1. Buat token dan komponen inti.
2. Terapkan ke satu halaman representatif.
3. Periksa light/dark, mobile/desktop, keyboard, dan kontras.
4. Perbaiki aturan global sebelum menyalin ke semua halaman.
5. Lanjut ke halaman lain memakai komponen yang sama, tetapi susunan section disesuaikan dengan pesan.
6. Lakukan audit konsistensi visual setelah semua halaman selesai.
