# EXECUTE 11 — DEPLOYMENT PREVIEW DAN KESIAPAN DOMAIN

## Baca

`main.md`, `guide.md`, `architecture.md`, `security-and-privacy.md`, `seo-and-news.md`, `testing-and-acceptance.md`, `references.md`.

## Tujuan

Menyiapkan deployment ke Vercel melalui Preview dan menyiapkan rencana go-live tanpa mengubah DNS/production tanpa izin.

## Tugas

1. Verifikasi Vercel preset/framework deployment versi terbaru dan konfigurasi SSR.
2. Siapkan project link hanya bila akses tersedia dan pemilik mengizinkan.
3. Pastikan environment variables Local/Preview/Production terpisah. Jangan pernah menampilkan secret.
4. Jalankan deployment Preview. Catat URL Preview yang benar dari hasil deployment aktual.
5. Uji public domain preview dan admin host preview sesuai rute/subdomain yang sudah ditetapkan. Jika subdomain belum dapat diuji, tandai BLOCKED dan dokumentasikan cara uji.
6. Pastikan callback URL Auth, redirect, cookies, CORS/origin, email provider, bindings/kredensial Cloudflare D1 & R2, dan allowed hosts sesuai environment.
7. Pastikan canonical dan sitemap production menggunakan `https://pt-gmg.com` hanya saat domain final siap; Preview tidak boleh mengkanonikalkan ke production secara salah.
8. Buat runbook domain: host canonical apex/www, `admin.pt-gmg.com`, DNS records yang diminta Vercel, HTTPS verification, redirects dan rollback. Jangan mengubah DNS sendiri tanpa izin.
9. Pastikan halaman admin noindex dan auth tetap aktif meskipun deployment protection digunakan.
10. Dokumentasikan backup, migration, rollback, monitoring/error log, dan pemilik akses.

## Gerbang

Preview sukses dan diuji; environment secrets terpisah; rencana DNS/domain siap; tidak ada perubahan production/DNS tanpa persetujuan.
