# Riset SEO Etis & Pedoman Editorial Berita — PT Galaksi Mitra Gemilang (GMG)

**Tanggal Disusun:** 7 Desember 2026  
**Ruang Lingkup:** Tahap 6 — Fondasi CMS Berita, Riset Keyword 3 Pilar Layanan, Arsitektur SEO Teknis, dan Tata Kelola Editorial

---

## 1. Prinsip Riset & Kebijakan SEO GMG

1. **Relevansi terhadap Intent Nyata:** Setiap halaman dan artikel menargetkan satu intent pencarian utama yang selaras dengan tiga pilar solusi GMG, bukan *keyword stuffing* atau produksi artikel massal tanpa nilai informasional.
2. **Tanpa Klaim Berlebihan:** Artikel maupun metadata dilarang menjanjikan peringkat #1 Google, angka trafik palsu, atau jaminan persentase ROI/TKDN.
3. **Pemisahan Fakta & Promosi:** Artikel informasional di `/berita` menjelaskan regulasi, kerangka kerja, maupun pertimbangan teknis secara objektif serta menyertakan tautan rujukan ke sumber primer resmi.

---

## 2. Klaster Topik & Riset Keyword (Berdasarkan 3 Pilar Layanan GMG)

### Pilar 1 — Sales & Marketing (Termasuk Fitur Spesifik)

| Sub-Klaster | Contoh Query / Bahasa Pencarian | Search Intent | Halaman Tujuan / Peran | Sumber Primer Pendukung |
|---|---|---|---|---|
| **Direct Sales** | `penyedia tenaga sales B2B`, `jasa outsourcing tenaga penjualan lapangan`, `rekrutmen tim sales perusahaan` | Komersial / Evaluasi Mitra | `/layanan/sales-marketing` + Artikel edukasi manajemen kinerja sales di `/berita` | Dokumentasi proses operasional internal & perjanjian kerja sama komersial (belum diklaim angka hasil sebelum kontrak) |
| **Social Media Management** | `jasa pengelolaan media sosial bisnis`, `manajemen konten TikTok Instagram Facebook perusahaan` | Komersial / Informasional | `/layanan/sales-marketing` + Panduan tata kelola kalender konten B2B/UMKM | Pedoman kreator & bisnis resmi Meta Business Help (`facebook.com/business/help`) & TikTok Business Help Center (`ads.tiktok.com/help`) |
| **Digital Paid Ads** | `jasa iklan Meta Ads Google Ads TikTok Ads`, `pengelolaan iklan digital transparan`, `audit laporan kampanye iklan` | Komersial / Perbandingan | `/layanan/sales-marketing` + Edukasi struktur laporan kampanye aktual | Google Ads Help (`support.google.com/google-ads`) & Meta Business Help |

### Pilar 2 — Software & AI Automation

| Sub-Klaster | Contoh Query / Bahasa Pencarian | Search Intent | Halaman Tujuan / Peran | Sumber Primer Pendukung |
|---|---|---|---|---|
| **Website & Aplikasi Web Kustom** | `jasa pembuatan website perusahaan B2B`, `pengembangan aplikasi web custom indonesia`, `sistem web operasional kantor` | Komersial / Spesifikasi | `/layanan/software-ai-automation` + Artikel arsitektur web & keamanan | Google Search Essentials (`developers.google.com/search/docs/essentials`) & OWASP ASVS (`owasp.org`) |
| **Otomasi Alur Kerja & AI** | `implementasi AI automation bisnis`, `otomasi alur kerja administrasi perusahaan`, `audit alur kerja sebelum otomasi` | Informasional / Pertimbangan Teknis | `/layanan/software-ai-automation` + Studi edukatif audit alur kerja | Dokumentasi keamanan & arsitektur sistem resmi penyedia layanan terkait |

### Pilar 3 — OEM, White Label & TKDN

| Sub-Klaster | Contoh Query / Bahasa Pencarian | Search Intent | Halaman Tujuan / Peran | Sumber Primer Pendukung |
|---|---|---|---|---|
| **OEM & White Label (PC AIO & IFP)** | `jasa OEM white label PC All in One`, `mitra white label Interactive Flat Panel IFP`, `penghubung pabrik perangkat komputasi bermerek` | Komersial B2B / Pengadaan | `/layanan/oem-white-label-tkdn` + Artikel persiapan spesifikasi & kualitas OEM | Spesifikasi teknis mitra pabrikan resmi yang telah disetujui publikasi (tanpa mencatut merek pihak lain) |
| **Pendampingan Administrasi TKDN** | `pendampingan persiapan proses TKDN`, `alur verifikasi TKDN SIINas LVI`, `permenperin 35 tahun 2025 TKDN BMP` | Informasional Regulasi / Pra-Pengadaan | `/layanan/oem-white-label-tkdn` + Artikel regulasi berbasis sumber resmi | Portal P3DN Kementerian Perindustrian (`tkdn.kemenperin.go.id`) & Permenperin No. 35 Tahun 2025 tentang Sertifikasi TKDN dan BMP |

### Klaster Pendukung — Wawasan Industri & Pengadaan B2B

| Sub-Klaster | Contoh Query / Bahasa Pencarian | Search Intent | Halaman Tujuan / Peran | Sumber Primer Pendukung |
|---|---|---|---|---|
| **Tata Kelola Pengadaan & Keamanan Data** | `standar dokumentasi pengadaan B2B`, `pemisahan dokumen publik dan rahasia klien` | Informasional | `/berita?kategori=wawasan-industri` & `/tentang` | Regulasi pengadaan terkait & praktik tata kelola privasi data |

---

## 3. Pedoman Editorial Berita & Fact-Checking

### 3.1 Alur Status Editorial (CMS & RBAC)

Siklus konten berita pada CMS GMG mengikuti urutan:

`draft -> in_review -> approved -> scheduled / published -> archived`

- **`viewer`**: Hanya membaca daftar dan detail. Tidak berwenang mengubah status.
- **`editor`**: Menyusun/mengedit `draft`, mengirim ke `in_review`, atau mengembalikan dari `approved`/`archived` ke `draft`/`in_review` bila perlu revisi. Editor **tidak boleh melompati review** langsung menjadi `published`.
- **`admin` / `super_admin`**: Meninjau hasil fact-check, menyetujui (`approved`), menjadwalkan (`scheduled`), menerbitkan (`published`), atau mengarsipkan (`archived`).

### 3.2 Pemisahan Tiga Tanggal Wajib

Agar akurat bagi pembaca maupun mesin pencari (`BlogPosting` JSON-LD & audit redaksi):
1. **`tanggalKejadian` (*Tanggal Peristiwa / Regulasi*)**: Kapan peristiwa industri, pengumuman instansi, atau aturan benar-benar ditetapkan (misalnya tanggal berlakunya regulasi).
2. **`tanggalPublikasi` (*Tanggal Diterbitkan*)**: Kapan artikel GMG pertama kali ditayangkan ke publik. Dilarang mengubah tanggal publikasi lama hanya demi kesan "baru".
3. **`tanggalPembaruan` (*Pembaruan Terakhir*)**: Hanya diperbarui apabila terdapat revisi faktual atau penambahan informasi substansial—bukan perubahan tanda baca minor.

### 3.3 Daftar Periksa Fact-Check Sebelum Status `published`

- [ ] Setiap klaim angka, aturan, atau pernyataan instansi merujuk ke sumber primer resmi dan tercatat dalam `referensiSumber` (`judul`, `url` HTTPS valid, `penerbit`, `tanggalPublikasi`).
- [ ] Peran GMG dinyatakan akurat (misalnya pada topik TKDN, GMG ditegaskan sebagai pendamping koordinasi/fasilitator—bukan LVI atau otoritas penerbit sertifikat resmi).
- [ ] Gambar utama (jika ada) berasal dari aset sah bebas masalah lisensi serta memiliki `gambarAlt` deskriptif.
- [ ] Metadata `seoTitle`, `seoDescription`, `ringkasan`, `penulis`, dan `editor` terisi lengkap serta mencerminkan isi yang benar-benar tampil pada halaman.
- [ ] Jika `slug` diubah setelah tayang, `slug` sebelumnya dimasukkan ke `slugLama` agar menghasilkan HTTP `301` ke URL kanonik baru.

---

## 4. Aturan Indexing & SEO Teknis Aktif

- **HTML SSR**: Rute publik (`/`, `/layanan`, `/layanan/:slug`, `/tentang`, `/berita`, `/berita/:slug`, `/hubungi-kami`) merender konten utama, `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph, dan JSON-LD langsung di respons HTML server.
- **`/sitemap.xml`**: Dihasilkan dinamis dari repositori publik dan **hanya** menyertakan URL canonical dengan status `published` (serta `izinPublikasi === true` untuk portofolio). URL `/admin`, `/login`, `/_dev/*`, artikel `draft`/`in_review`/`approved`/`scheduled`/`archived`, parameter filter/duplikat, serta halaman legal `noindex` (`/kebijakan-privasi`, `/syarat-ketentuan`) tidak dimasukkan.
- **`/robots.txt`**: Mengizinkan crawl publik, mendeklarasikan `Disallow: /admin`, `/login`, `/_dev`, `/api/`, dan menunjuk `Sitemap: <origin>/sitemap.xml`. (`robots.txt` tidak dijadikan pengganti autentikasi server.)
- **Isolasi Seed Demo**: Artikel contoh (`src/data/berita.seed.dev.ts`) terpisah dari `src/data/berita.json` (`[]`), hanya dapat diakses melalui `/_dev/berita-preview` pada mode non-produksi (`404` pada produksi), dan diberi header `X-Robots-Tag: noindex, nofollow` serta `<meta name="robots" content="noindex, nofollow">`.
