# SEO TEKNIS, KONTEN, DAN BERITA GMG

## 1. Prinsip SEO

Prioritaskan halaman yang bermanfaat, orisinal, dapat diakses, dan menjawab maksud pencarian. Jangan menjanjikan peringkat atau trafik. SEO bukan sekadar keyword stuffing, schema markup, atau menambah artikel secara massal.

## 2. SEO teknis wajib

- SSR/HTML awal memuat isi penting dan metadata utama.
- Setiap halaman punya title dan meta description unik.
- Heading terstruktur dan satu H1 utama yang jelas.
- Canonical konsisten dan host canonical ditetapkan.
- Internal links menggunakan tautan crawlable.
- URL pendek, stabil, mudah dimengerti, dan slug unik.
- `sitemap.xml` otomatis memuat URL publik canonical yang layak indeks.
- `robots.txt` disediakan dengan aturan yang benar; robots bukan pengganti auth.
- `noindex` untuk admin, login admin, preview, draft, pencarian internal, dan halaman lain yang tidak perlu indeks.
- 404, redirect 301, dan penanganan slug berubah dengan benar.
- Open Graph/Twitter metadata untuk share.
- Gambar dioptimasi, dimensi/aspect ratio disediakan, alt text deskriptif.
- Hindari duplicate content dan pagination yang membingungkan.
- Core Web Vitals dan performa mobile diperiksa.

## 3. Structured data

Gunakan schema.org hanya untuk data yang benar dan relevan, misalnya:

- `Organization` untuk identitas perusahaan.
- `WebSite` bila sesuai.
- `BreadcrumbList` untuk halaman bertingkat.
- `Article` atau `BlogPosting` untuk artikel berita yang memenuhi pedoman.
- `Service` bila tepat dan sesuai fakta.

Jangan menambah `Review`, `AggregateRating`, `Product`, `LocalBusiness`, alamat kantor, rating, harga, sertifikasi, atau sameAs palsu. Structured data harus mencerminkan konten yang terlihat dan benar.

## 4. Keyword / topik awal

Riset keyword harus dilakukan saat tahap SEO berdasarkan data dan bahasa pencarian aktual. Ini hanya tema awal, bukan keyword final:

- penyedia tenaga sales / sales outsourcing;
- jasa digital marketing / pengelolaan iklan digital;
- pengembangan website dan aplikasi custom;
- AI automation untuk bisnis;
- OEM dan white label produk teknologi;
- PC All-in-One dan Interactive Flat Panel;
- pendampingan proses TKDN;
- digitalisasi UMKM dan transformasi operasional.

Jangan memaksakan semua frasa pada satu halaman. Cocokkan satu halaman dengan satu intent utama dan beberapa intent pendukung.

## 5. Rencana SEO per halaman

- Beranda: identitas GMG dan ringkasan cakupan solusi.
- Layanan: empat kategori dan kaitan kebutuhan bisnis.
- Detail layanan: intent spesifik dengan penjelasan yang mendalam dan jujur.
- Tentang: entity/company context, sejarah dan legal publik.
- Portofolio: bukti pengalaman yang boleh dipublikasikan.
- Berita: query informasional dan topical authority.
- Hubungi Kami: intent komersial/kontak.
- Legal: dapat diakses dari footer, tidak dioptimasi untuk keyword komersial.

## 6. Editorial workflow berita

Siklus:

`ide -> riset sumber -> outline -> penulisan orisinal -> fact-check -> review editor -> publish -> update bila substansial`

Untuk berita terbaru, selalu bedakan:

- tanggal artikel diterbitkan;
- tanggal peristiwa terjadi;
- tanggal halaman diperbarui;
- apakah kabar merupakan pengumuman, rencana, opini, atau fakta yang telah berlaku.

Prioritaskan sumber primer: dokumentasi resmi platform, pengumuman resmi perusahaan/instansi, peraturan, standar, dan publikasi otoritatif. Media tepercaya dapat menjadi konteks tambahan. Cantumkan sumber dan tautan yang valid.

Jangan menyalin artikel. Jangan membuat kutipan fiktif. Jangan menulis judul sensasional. Jangan mengubah tanggal demi freshness. Jangan membuat konten AI massal tanpa review manusia.

## 7. CMS metadata berita

- title
- slug
- excerpt
- body/content
- category_id
- tags
- author/editor
- featured_image_id + alt_text
- status
- published_at
- updated_at
- seo_title
- seo_description
- canonical_url (opsional, jika ada alasan)
- og_image_id
- source_references
- created_at/created_by
- updated_by

## 8. Indexing dan admin

- Sitemap hanya memuat konten public dengan status published.
- Draft dan preview jangan bisa diindeks.
- URL admin/login tidak masuk sitemap.
- Terapkan `noindex` untuk admin dan `X-Robots-Tag` bila tepat.
- Jangan menganggap `robots.txt Disallow` membuat data privat aman.

## 9. Search Console dan analytics

Setelah domain resmi aktif dan verifikasi dilakukan oleh pemilik:

- verifikasi Google Search Console;
- submit sitemap;
- pantau indexing, crawl, dan enhancement;
- gunakan analytics hanya setelah penilaian privasi/consent;
- jangan menampilkan statistik trafik palsu.
