# EXECUTE 6 — BERITA, CMS CONTENT MODEL, DAN SEO TEKNIS

## Baca

`main.md`, `guide.md`, `architecture.md`, `content-strategy.md`, `seo-and-news.md`, `security-and-privacy.md`, `testing-and-acceptance.md`, `references.md`.

## Tujuan

Membangun halaman berita yang SSR/SEO-ready dan fondasi CMS editorial.

## Tugas

1. Rancang daftar berita `/berita`, detail `/berita/:slug`, kategori/tag dan pagination yang crawlable.
2. Buat content model: judul, slug, excerpt, isi, kategori, tag, penulis/editor, gambar + alt, status, tanggal publikasi/pembaruan, SEO metadata, Open Graph, canonical opsional, dan referensi sumber.
3. Gunakan sumber data sementara berbasis `.json` + adapter/repository `.ts` dengan kontrak identik untuk nantinya dimigrasi ke tabel Cloudflare D1 dan media Cloudflare R2. Hindari artikel hard-coded di dalam komponen UI sebagai berita aktual.
4. Buat workflow draft/review/approved/published/archived yang selaras dengan role admin.
5. Implementasikan metadata unik dan schema Article/BlogPosting sesuai konten yang benar-benar visible.
6. Buat sitemap otomatis dari halaman/artikel published. Buat robots.txt yang tepat. Jangan sertakan admin/draft/preview.
7. Terapkan canonical, Open Graph, breadcrumb, 404, redirect slug, dan internal linking.
8. Lakukan riset SEO aktual secara etis. Kembangkan cluster topik dari tiga pilar (termasuk sub-fitur Sales & Marketing); catat keyword research, search intent, dan sumber.
9. Untuk artikel demo, tampilkan hanya di seed/dev. Jangan memalsukan tanggal/kabar.
10. Buat dokumentasi editorial: sumber primer, tanggal kejadian vs tanggal publikasi, fact-check dan review editor.

## Validasi

- HTML SSR berita memuat isi dan metadata.
- Sitemap hanya URL public published.
- Draft/preview noindex dan terproteksi sesuai mode.
- Schema valid dan tidak memuat klaim palsu.
- Pagination/category/detail dan canonical benar.

## Gerbang

Berita dapat diindeks dengan benar, tidak ada konten palsu, serta workflow editorial jelas dan siap tersambung ke CMS.
