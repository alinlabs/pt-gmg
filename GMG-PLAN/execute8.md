# EXECUTE 8 — ADMIN SUBDOMAIN, AUTH, ROLE, DAN CMS INTI

## Baca

`main.md`, `guide.md`, `architecture.md`, `admin-panel.md`, `security-and-privacy.md`, `testing-and-acceptance.md`, `references.md`.

## Tujuan

Membangun dasar admin yang aman dan CMS berita/portofolio. Jangan menganggap route tersembunyi cukup.

## Tugas

1. Audit keputusan host/subdomain dari Execute 1. Putuskan single Vercel project host-aware atau dua project bila lebih aman/bersih; dokumentasikan trade-off dan cara kerja routing.
2. Buat login/logout tanpa public sign-up. Integrasikan provider Auth yang dipilih.
3. Verifikasi sesi pada server untuk setiap route, loader, action, dan endpoint. Gunakan mekanisme validasi token terbaru provider; jangan percaya data sesi mentah dari client sebagai otorisasi.
4. Implementasikan role minimal super_admin/admin/editor/(viewer jika perlu) dengan default-deny dan least privilege.
5. Siapkan skema SQL terversi untuk **Cloudflare D1** (`db/migrations/`) beserta implementasi adapter D1 menggantikan atau mendampingi mode JSON+TS sementara, serta integrasi **Cloudflare R2** untuk media publik & dokumen privat. Tegakkan seluruh otorisasi per operasi di server dengan *parameterized queries* dan jangan pernah mengirim token Cloudflare ke browser.
6. Buat layout admin: login, sidebar, header, breadcrumb, responsive table, form dan feedback states.
7. Buat modul CRUD berita dengan workflow status dan permission.
8. Buat modul CRUD portofolio dengan izin publikasi, media, dan metadata.
9. Buat route admin tidak muncul di navigasi publik/sitemap, noindex, dan host routing sesuai keputusan. Tetap jaga auth di semua route.
10. Buat bootstrap admin pertama dengan prosedur aman yang tidak membuka public signup atau hardcoded default password.
11. Buat audit log untuk login/aksi penting tanpa mencatat password/token.

## Validasi keamanan wajib

- anonymous -> deny;
- authenticated tanpa role -> deny;
- editor -> boleh edit konten sesuai policy, tidak boleh mengubah role/settings;
- admin -> hak sesuai policy;
- super_admin -> akses kritis;
- akses URL langsung dan request API secara manual;
- uji private media Cloudflare R2 dan otorisasi query Cloudflare D1.

## Gerbang

Admin hanya dapat digunakan oleh akun yang terotorisasi; setiap operasi dicek di server (dan D1/R2); tidak ada secret/token di browser; CRUD berita/portofolio bekerja melalui adapter D1/JSON-TS; admin subdomain/host routing terdokumentasi dan teruji pada Preview.
