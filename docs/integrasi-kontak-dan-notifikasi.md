# Dokumentasi Integrasi Formulir Kontak & Notifikasi Prospek — GMG

**Tahap:** Execute 7 (`GMG-PLAN/execute7.md`)  
**Pembaruan Terakhir:** 7 Desember 2026

---

## 1. Arsitektur Alur Penerimaan Prospek

1. **Halaman `/hubungi-kami`** (`src/pages/public/hubungi-kami/route.tsx` + `form-konsultasi.tsx`):
   - Memvalidasi konteks URL `?layanan=` dan `?fitur=` terhadap katalog layanan aktif (`layanan.json` / repository).
   - Hanya meminta field minimum: `nama`, `organisasi` (opsional), `email` / `telepon` (minimal satu), `layananSlug`, `fiturSpesifik` (opsional), `ringkasanKebutuhan`, serta checkbox `persetujuanPrivasi` tertaut ke `/kebijakan-privasi`.
   - Tidak menggunakan input tersembunyi untuk membawa konteks layanan maupun cookie pelacakan iklan.
2. **Endpoint Server `POST /api/kontak`** (`src/pages/api/kontak/route.ts` + `src/services/kontak-handler.ts`):
   - Menolak `GET` (`405 Method Not Allowed`, `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`) sehingga data prospek tidak pernah dapat dibaca oleh publik.
   - Memverifikasi `Origin` / `Referer` terhadap host aktif (`403` bila lintas asal).
   - Membatasi ukuran payload (`<= 16 KB`), menjalankan rate limit sliding-window per IP (`5 permintaan / 10 menit`, `429 Retry-After`), mendeteksi honeypot anti-bot (`website`), dan mencegah pengiriman duplikat beruntun (`409`).
   - Menvalidasi seluruh field ulang di server (`src/lib/validasi/kontak.ts`), termasuk sanitasi karakter kontrol dan normalisasi email/telepon.

---

## 2. Penyimpanan Sementara vs Cloudflare D1 (Tahap 8)

- Saat `DATA_SOURCE_MODE=json` (atau binding Cloudflare D1 belum aktif), `ProspekRepository` (`src/services/prospek-repository.ts`) menyimpan data di memori proses (`development_memory`) tanpa menulis data pribadi prospek ke file statis `.json`.
- Pada respons API dan UI konfirmasi, status tersebut disampaikan secara jujur. Penyimpanan persisten pada tabel `inquiries` di **Cloudflare D1** beserta antarmuka tindak lanjut admin (`baru`, `diproses`, `dihubungi`, `selesai`, `spam_diarsipkan`) akan disambungkan pada Tahap 8 & Tahap 9.

---

## 3. Setup Notifikasi Email Server-Side

Pengirim notifikasi (`src/services/email-notifier.ts`) membaca variabel lingkungan berikut **hanya di server**:

- `EMAIL_PROVIDER_API_KEY` — API key layanan email transaksional (mis. Resend-compatible API).
- `EMAIL_PROVIDER_ENDPOINT` — opsional, default ke `https://api.resend.com/emails` (wajib HTTPS).
- `CONTACT_FROM_EMAIL` — alamat pengirim terverifikasi domain (mis. `noreply@pt-gmg.com`).
- `CONTACT_NOTIFY_EMAIL` — kotak masuk internal penerima prospek baru.

Apabila kredensial di atas belum terisi pada environment aktif, server mengembalikan status `kredensial_belum_dikonfigurasi` secara aman tanpa error crash, tanpa membocorkan secret ke browser, dan tanpa menaruh nilai rahasia di repository.
