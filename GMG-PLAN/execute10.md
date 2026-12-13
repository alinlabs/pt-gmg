# EXECUTE 10 — AUDIT MUTU, KEAMANAN, PERFORMA, DAN AKSESIBILITAS

## Baca

Seluruh dokumen utama, terutama `testing-and-acceptance.md`, `security-and-privacy.md`, `seo-and-news.md`, `design-system.md`.

## Tujuan

Audit menyeluruh terhadap website dan memperbaiki temuan sebelum deployment.

## Tugas

1. Jalankan typecheck, lint, unit test, integration test, e2e, build dan pemeriksaan dependency yang tersedia.
2. Uji seluruh route public, admin, 404, error state, dan alur kontak via automated test dan browser test non-visual (DOM snapshot/`eval`/console/network — **tanpa mengambil screenshot atau gambar**).
3. Uji desktop/mobile dan light/dark pada viewport yang ditentukan berdasarkan source code serta evaluasi DOM/computed style/overflow non-visual (tanpa screenshot).
4. Lakukan accessibility review: keyboard, focus, labels, semantics, contrast, reduced motion, dialog, nav, form errors.
5. Lakukan security review berdasarkan OWASP ASVS level yang sesuai untuk konteks situs; scope dan hasil harus dicatat, jangan mengklaim sertifikasi.
6. Uji auth/role, otorisasi server-side & *parameterized queries* Cloudflare D1, upload & akses bucket privat Cloudflare R2, cache behavior, security headers, form spam/rate limit, XSS output encoding, CSRF/origin, dan session invalidation.
7. Audit SEO: title, description, canonical, sitemap, robots, schema, open graph, internal links, indexing status, duplicate URLs.
8. Audit performa: image optimization, font, bundle, third party scripts, layout shifts, Core Web Vitals bila tool tersedia.
9. Hapus debug logs, dummy production data, broken links, unused deps, dead code, TODO kritis, dan hardcoded secret.
10. Buat `docs/laporan-qa.md`, `docs/laporan-keamanan.md`, dan daftar backlog non-blocking.

## Peraturan

Jangan menurunkan standar test, mematikan lint, melemahkan otorisasi server/query D1, atau menyembunyikan error agar build hijau. Perbaiki akar masalah.

## Gerbang

Tidak ada isu blocker/critical yang belum terselesaikan. Isu medium/low terdokumentasi dan ada keputusan risiko. Build dan test utama lulus.
