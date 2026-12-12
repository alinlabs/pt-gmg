# EXECUTE 7 — HUBUNGI KAMI DAN PENERIMAAN PROSPEK

## Baca

`main.md`, `guide.md`, `security-and-privacy.md`, `admin-panel.md`, `testing-and-acceptance.md`.

## Tujuan

Membuat form prospek yang ringkas, aman, dan benar-benar masuk ke sistem.

## Tugas

1. Bangun halaman `/hubungi-kami` dengan intro yang relevan dan field minimum: nama, organisasi opsional, email/telepon (minimal satu), layanan, ringkasan kebutuhan, persetujuan privasi.
2. Berikan label, helper text, validasi per field, error summary, success state, loading state, dan fallback ketika gagal.
3. Implementasikan server action/API route sesuai stack. Semua input divalidasi ulang di server.
4. Simpan data prospek ke Cloudflare D1 melalui adapter repository bila sudah terkonfigurasi; bila masih berada pada fase data statis `.json` / development tanpa binding D1 aktif, tangani secara jujur dengan mode development aman dan jangan berpura-pura menyimpan permanen ke berkas `.json` statis.
5. Proteksi spam/rate limit, honeypot bila sesuai, CSRF/origin validation, length limits, sanitasi/encoding saat menampilkan pesan.
6. Simpan waktu masuk dan status prospek. Buat struktur status untuk admin.
7. Konfigurasi notifikasi email melalui provider server-side. Bila credential tidak tersedia, tulis setup yang dibutuhkan dan jangan memasukkan secret palsu.
8. Jangan meminta data pribadi yang tidak diperlukan.
9. Pastikan halaman dan proses mengikuti Kebijakan Privasi.

## Validasi

- Test valid submit, invalid fields, spam/limit, server error, no provider credentials, dan duplicate submit.
- Pastikan tidak ada secret di browser.
- Pastikan data prospek tidak public dan tidak masuk sitemap/log publik.

## Gerbang

Form dapat mengirim dan menyimpan data pada environment yang terkonfigurasi; semua kegagalan ditangani jujur; privasi dan keamanan minimum terpenuhi.
