# EXECUTE 3 — PUBLIC SHELL DAN HALAMAN BERANDA

## Baca

`main.md`, `guide.md`, `architecture.md`, `design-system.md`, `content-strategy.md`, `testing-and-acceptance.md`, dan hasil tahap sebelumnya.

## Tujuan

Menyelesaikan public shell dan beranda sebagai landing page utama yang meyakinkan dan ringkas.

## Tugas

1. Implementasikan route public root dan layout public menggunakan komponen global.
2. Header desktop: brand mark (pakai aset resmi bila tersedia), menu Beranda/Layanan Kami/Tentang/Berita/Hubungi Kami, theme toggle, CTA.
3. Mobile nav: drawer/sheet aksesibel, focus behavior benar, tidak mengunci scroll secara salah.
4. Rancang hero dengan headline spesifik GMG, subheadline, CTA konsultasi dan jelajahi layanan. Jangan gunakan template copy generik yang tidak menyebut positioning GMG.
5. Buat section ringkasan tiga pilar layanan (termasuk sub-fitur spesifik di dalam Sales & Marketing) dengan informasi akurat dan tautan menuju detail/anchor yang valid.
6. Buat section profil/kepercayaan yang menampilkan sejarah sejak 2021 dan cakupan kemitraan secara hati-hati. Hindari statistik dan logo yang belum diberikan.
7. Buat section pendekatan kerja, ringkasan portofolio hanya jika data real tersedia, berita pilihan hanya jika data valid, dan CTA kontak.
8. Footer dengan tautan halaman dan legal. Kontak/social hanya dari konfigurasi resmi; bila belum ada, sembunyikan elemen terkait tanpa placeholder rekaan.
9. Tambahkan micro-interactions ringan: reveal, hover, shimmer loading bila ada async data, ticker hanya jika aset partner sah ada. Hormati reduced motion.
10. Pastikan semua section memiliki hierarki, komposisi, dan ritme yang tidak monoton.
11. Implementasikan metadata title/description, canonical, Open Graph dan schema Organization hanya dari informasi yang valid.

## Validasi

- SSR HTML dan metadata root.
- Link dan CTA.
- Responsif di seluruh viewport (dicek via source code dan `eval` DOM/overflow, tanpa screenshot/gambar).
- Dua tema (dicek via DOM class/token/computed check tanpa screenshot/gambar).
- Keyboard/focus/reduced motion.
- Tidak ada overflow, layout shift besar, logo/angka mitra palsu.

## Gerbang

Beranda layak sebagai landing page, menampilkan positioning dan tiga layanan beserta kapabilitas spesifiknya dengan jelas, dapat dinavigasi, responsive, dan konsisten dengan design system.
