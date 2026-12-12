# Daftar Kebutuhan Konten & Materi Resmi Perusahaan — GMG

**Prinsip Wajib (`main.md`):** Seluruh data identitas legal, kontak, alamat rinci, logo mitra, studi kasus, angka kinerja, dan dokumen perusahaan **tidak boleh direka**. Selama materi resmi belum diserahkan oleh pemilik/manajemen PT Galaksi Mitra Gemilang, fitur terkait akan menyembunyikan elemen tersebut secara elegan atau berstatus internal/draf.

---

## 1. Materi Prioritas Tinggi (Diperlukan Sebelum Go-Live / Produksi)

| No | Materi yang Dibutuhkan | Digunakan Pada | Dampak Jika Belum Tersedia |
|---|---|---|---|
| 1 | **Alamat kantor lengkap resmi** (yang diizinkan tampil publik) | Footer, `/tentang`, `/hubungi-kami` | Hanya menampilkan `Jakarta, Indonesia` |
| 2 | **Email resmi, nomor telepon, & WhatsApp bisnis** (beserta email penerima prospek) | Footer, `/hubungi-kami`, notifikasi prospek | Formulir tidak dapat mengirim notifikasi email nyata; kontak publik disembunyikan |
| 3 | **Logo resmi GMG** (SVG/PNG latar terang & gelap + favicon) | Header, Footer, Open Graph default | Menggunakan wordmark tipografi `GMG` sebagai fallback bersih |
| 4 | **Dokumen & metadata legalitas yang disetujui publik** (mis. akta/NIB/izin yang memang boleh dipublikasikan, bukan otomatis) | `/tentang` (area legalitas) | Area dokumen legal publik tetap kosong/tersembunyi |
| 5 | **Pengesahan teks Kebijakan Privasi & Syarat Ketentuan** oleh penasihat/perusahaan | `/kebijakan-privasi`, `/syarat-ketentuan` | Berstatus draf internal untuk review; belum boleh dianggap persetujuan hukum final |
| 6 | **Akun `super_admin` awal** (email resmi pengelola CMS) & kredensial provider email/Cloudflare D1+R2 | Admin panel, form kontak, migrasi D1/R2 | Sistem berjalan pada mode sementara JSON+TS / dev tanpa persistensi produksi |

---

## 2. Materi Penunjang Konten & Kredibilitas (Dapat Menyusul Bertahap)

| No | Materi yang Dibutuhkan | Digunakan Pada | Penanganan Sementara |
|---|---|---|---|
| 7 | **Profil visi, misi, dan nilai perusahaan** yang disahkan manajemen | `/tentang` | Tidak ditulis sebagai fakta resmi; bila disusun hanya sebagai draf internal |
| 8 | **Daftar klien/mitra resmi beserta izin tertulis penggunaan nama & logo** | Beranda, `/tentang` | Menggunakan narasi kategori industri umum tanpa logo/nama merek |
| 9 | **Studi kasus / portofolio terverifikasi** (judul, kebutuhan, lingkup GMG, hasil nyata, foto legal) | Beranda, `/layanan`, `/portofolio` | Data demo hanya untuk dev/seed; publik menampilkan status pembaruan portofolio |
| 10 | **Detail ruang lingkup teknis tiap pilar layanan** (terutama spesifikasi OEM PC All-in-One & IFP yang boleh dipublikasikan, serta alur kerja tiap divisi) | `/layanan/*` | Menggunakan narasi faktual sesuai `main.md` tanpa klaim angka/sertifikasi |
| 11 | **Foto asli kantor/tim/aktivitas/produk berlisensi** | Beranda, `/tentang`, `/layanan` | Tidak menggunakan foto stok tidak relevan atau gambar palsu |
| 12 | **Akun media sosial resmi perusahaan** (TikTok, Instagram, Facebook, LinkedIn, dll.) | Footer, schema `Organization` | Tautan sosial & `sameAs` dikosongkan sampai URL resmi terkonfirmasi |
| 13 | **PIC editorial & artikel berita awal terverifikasi** | `/berita`, `/berita/:slug` | Tidak menerbitkan berita rekaan; struktur siap diisi lewat CMS/JSON seed dev |

---

## 3. Keputusan Bisnis/Infrastruktur yang Ditunggu dari Pemilik (Opsional Sebelum Tahap 8–11)

1. **Konfirmasi hosting produksi final:** Cloudflare Workers/Pages (rekomendasi untuk integrasi native D1 & R2) atau Vercel (dengan akses D1/R2 melalui API).
2. **Konfirmasi canonical host publik:** `https://pt-gmg.com` (apex) atau `https://www.pt-gmg.com`.
3. **Provider pengiriman email transaksional** untuk notifikasi prospek (mis. Resend, Postmark, atau SMTP terotorisasi).
