# Keputusan Arsitektur — Website PT Galaksi Mitra Gemilang (GMG)

**Tanggal:** 7 Desember 2026  
**Acuan:** `GMG-PLAN/main.md`, `GMG-PLAN/architecture.md`, `GMG-PLAN/security-and-privacy.md`, `GMG-PLAN/seo-and-news.md`, dan verifikasi dokumentasi/npm aktual.

---

## 1. Verifikasi Dokumentasi & Ekosistem Terkini

Hasil pemeriksaan registry npm dan dokumentasi resmi pada Tahap 1:

- **React Router Framework Mode (`react-router` & `@react-router/dev` v8.5.3)**:
  - Mendukung `vite: '^7.0.0 || ^8.0.0'` dan `typescript: '^5.1.0 || ^6.0.0 || ^7.0.0'` secara *native* — cocok langsung dengan `vite@8.4.1` dan `typescript@7.0.2` yang terpasang di repository.
  - Mendukung `appDirectory: "src"` di `react-router.config.ts` dan deklarasi `src/routes.ts` yang memetakan URL langsung ke `src/pages/public/...` dan `src/pages/admin/...`.
- **Adapter Server & Hosting**:
  - `@react-router/express@8.5.3` membutuhkan `express: '^4.22.2 || ^5'` (saat ini di repo `^4.21.2`, perlu pembaruan minor di Tahap 2 jika memakai `@react-router/express`).
  - `@cloudflare/vite-plugin@1.72.1` + `@react-router/cloudflare@8.5.3` mendukung `vite@8` dan `wrangler@4` secara *native* untuk akses langsung binding **Cloudflare D1** & **Cloudflare R2** di runtime Workers.
  - `@vercel/react-router@1.3.7` saat ini memiliki *peer dependency* `@react-router/dev: '7'` (belum menargetkan v8 secara resmi).
- **Cloudflare D1 & R2**:
  - D1 menggunakan file migrasi SQL berurutan (`.sql`) dengan *parameterized queries* / prepared statements.
  - R2 mendukung *native Workers binding* (`env.BUCKET.get/put`) serta *presigned URL* S3-compatible melalui Web Crypto (`aws4fetch`) untuk upload/download terotorisasi.

---

## 2. Keputusan Arsitektur Inti

### Keputusan 1: Framework & SSR — React Router v8 Framework Mode (`appDirectory: "src"`, `ssr: true`)
- **Pilihan:** Mengadopsi **React Router v8 Framework Mode** dengan `ssr: true` dan `appDirectory: "src"` pada Tahap 2.
- **Alasan berbasis bukti:**
  1. Memenuhi kebutuhan SSR untuk SEO halaman publik, berita, dan metadata dinamis tanpa membuang fondasi **Vite 8 + React 19 + TypeScript 7** yang sudah terpasang.
  2. Mendukung pemetaan struktur direktori `src/pages/public/...` dan `src/pages/admin/...` secara bersih melalui `src/routes.ts`.
- **Alternatif & Trade-off:**
  - *Alternatif 1 (React Router v7 + `@vercel/react-router`):* Akan memaksa *downgrade* Vite dari v8 ke v7 atau memakai *peer dependency overrides*. Ditolak sebagai default karena menciptakan gesekan toolchain yang tidak perlu.
  - *Alternatif 2 (Vite SPA + Express manual):* Lebih sederhana, namun melemahkan SSR/SEO untuk `/berita/:slug`, canonical, dan OG metadata dinamis.
- **Implikasi Runtime Lokal vs Produksi:**
  - Lingkungan pengembangan/preview AI Studio mengharuskan server berjalan pada **port 3000** dengan Node/Express. Oleh karena itu, Tahap 2 perlu menyiapkan server dev/SSR berbasis Express (`server.ts` / `@react-router/express` atau React Router dev server pada port 3000) yang tetap menjaga kontrak loader/action independen dari runtime.
  - Untuk target produksi, rekomendasi utama adalah **Cloudflare Workers** (native binding D1 & R2 melalui `@cloudflare/vite-plugin`), atau Node/Vercel adapter apabila pemilik memilih Vercel dengan akses D1/R2 melalui HTTP/S3 API.

### Keputusan 2: Lapisan Data Dua Fase (`JSON + TypeScript` → `Cloudflare D1 & R2`)
- **Pilihan:** Memisahkan *domain services/repositories* (`src/services/*.ts`) dari sumber data aktual melalui antarmuka TypeScript asinkron (`Promise<...>`):
  - **Fase Sementara (Tahap 2–7):** Data publik & seed/dev disimpan sebagai berkas statis **`src/data/*.json`** yang divalidasi dengan skema/tipe TypeScript (`src/data/*.ts`, `src/types/*.ts`). Tidak ada komponen UI yang mengimpor `.json` secara langsung; seluruh akses data melewati `src/services/`.
  - **Fase Produksi (Tahap 8–9):** Menambahkan implementasi adapter **Cloudflare D1** (`src/lib/cloudflare/d1.ts` + migrasi SQLite di `db/migrations/`) dan **Cloudflare R2** (`src/lib/cloudflare/r2.ts`) di balik antarmuka `src/services/` yang sama.
- **Risiko & Mitigasi:**
  - *Risiko:* Form `/hubungi-kami` pada mode `.json` statis tidak dapat menulis permanen ke file JSON di lingkungan produksi read-only.
  - *Mitigasi:* Pada mode `DATA_SOURCE_MODE=json` tanpa D1 aktif, server action/endpoint tetap menjalankan validasi & proteksi spam lalu mengembalikan status jujur mode development/non-persisten (tidak memalsukan penyimpanan permanen) hingga binding/kredensial D1 aktif.

### Keputusan 3: Strategi Host Admin (`admin.pt-gmg.com`) & Keamanan Sesi
- **Pilihan:** Satu codebase dengan **host-aware routing** + autentikasi/otorisasi server-side penuh:
  - Di produksi, request dengan host `admin.pt-gmg.com` diarahkan ke rute modul `src/pages/admin/...` dan diblokir dari host publik `pt-gmg.com`.
  - Di lingkungan Preview/lokal (yang hanya memiliki satu host/domain preview tanpa DNS subdomain), rute admin dapat diuji via prefix `/admin` yang selalu ditandai `noindex`, `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, serta tetap memaksa verifikasi sesi server-side.
- **Keamanan Auth (karena D1 tidak menyediakan Auth terkelola):**
  - Autentikasi admin menggunakan password hashing kuat (mis. Scrypt/Argon2/PBKDF2 Web Crypto yang kompatibel dengan Node & Workers), signed session cookie (`HttpOnly`, `Secure` di HTTPS, `SameSite=Lax`), token sesi/revocation tercatat di D1, serta *role-based access control* (`super_admin`, `admin`, `editor`, `viewer`) dengan prinsip *default-deny* di server.
  - Tidak ada *public sign-up*; bootstrap `super_admin` pertama dilakukan via CLI/script/seed terenkripsi tanpa password bawaan di source code.

---

## 3. Peta Route (Sitemap & Admin Routing)

### Route Publik (Terindeks sesuai status publikasi)
| URL | Modul Target (`src/pages/public/...`) | Keterangan |
|---|---|---|
| `/` | `beranda/route.tsx` | Ringkasan positioning, 3 layanan utama, kepercayaan sejak 2021, cuplikan berita/portofolio berizin, CTA |
| `/layanan` | `layanan/route.tsx` | Penjelasan lengkap 3 pilar layanan beserta fitur spesifik + daftar portofolio terverifikasi |
| `/layanan/sales-marketing` | `layanan/detail/route.tsx` | Detail layanan Sales & Marketing (Direct Sales, Social Media, Paid Ads) |
| `/layanan/software-ai-automation` | `layanan/detail/route.tsx` | Detail layanan Software & AI Automation |
| `/layanan/oem-white-label-tkdn` | `layanan/detail/route.tsx` | Detail layanan OEM, White Label & pendampingan TKDN |
| `/tentang` | `tentang/route.tsx` | Profil perusahaan, sejarah sejak 2021, area dokumen legal publik berizin |
| `/berita` | `berita/daftar/route.tsx` | Daftar artikel berita published, filter kategori/tag, pagination |
| `/berita/:slug` | `berita/detail/route.tsx` | Detail berita published, metadata SEO, referensi sumber |
| `/portofolio` | `portofolio/daftar/route.tsx` | Opsional/tampil aktif bila materi berizin tersedia |
| `/portofolio/:slug` | `portofolio/detail/route.tsx` | Detail portofolio berizin |
| `/hubungi-kami` | `hubungi-kami/route.tsx` | Formulir prospek tervalidasi + proteksi spam |
| `/kebijakan-privasi` | `kebijakan/privasi.tsx` | Draf kebijakan privasi (memerlukan review legal sebelum tayang final) |
| `/syarat-ketentuan` | `kebijakan/syarat-ketentuan.tsx` | Draf syarat & ketentuan (memerlukan review legal sebelum tayang final) |
| `/kebijakan-cookie` | `kebijakan/cookie.tsx` | Hanya aktif jika cookie non-esensial digunakan |
| `/sitemap.xml` | Resource route | XML otomatis berisi URL publik canonical berstatus `published` |
| `/robots.txt` | Resource route | Aturan crawler (mengarahkan ke `sitemap.xml`, disallow internal admin/preview) |

### Route Admin (`admin.pt-gmg.com` / fallback Preview terproteksi, selalu `noindex`)
| Path (pada host admin) | Modul Target (`src/pages/admin/...`) | Hak Akses Minimum |
|---|---|---|
| `/login` | `login/route.tsx` | Publik (khusus autentikasi, tanpa sign-up) |
| `/` | `dashboard/route.tsx` | Semua role admin aktif |
| `/berita` | `berita/route.tsx` | `editor`, `admin`, `super_admin` |
| `/portofolio` | `portofolio/route.tsx` | `editor`, `admin`, `super_admin` |
| `/layanan` | `layanan/route.tsx` | `admin`, `super_admin` |
| `/kontak-masuk` | `kontak-masuk/route.tsx` | `admin`, `super_admin` |
| `/media` | `media/route.tsx` | `editor`, `admin`, `super_admin` |
| `/dokumen-legal` | `dokumen-legal/route.tsx` | `admin`, `super_admin` |
| `/pengaturan` | `pengaturan/route.tsx` | `super_admin` (sebagian baca `admin`) |
| `/pengguna` | `pengguna/route.tsx` | `super_admin` |
| `/audit-log` | `pengguna/audit-log.tsx` | `super_admin` |

---

## 4. Rancangan Data Tingkat Tinggi (Kontrak JSON+TS → Cloudflare D1 & R2)

| Entitas | Berkas Sementara (`src/data/`) | Tabel Cloudflare D1 (`db/migrations/`) | Kaitan Cloudflare R2 |
|---|---|---|---|
| Profil & Pengaturan Situs | `pengaturan-situs.json` + `.ts` | `pengaturan_situs` | Bucket publik (logo/favicon/OG default) |
| Layanan (3 Pilar + Fitur) | `layanan.json` + `.ts` | `layanan` | Bucket publik (ilustrasi resmi bila ada) |
| Portofolio | `portofolio.json` + `.ts` | `portofolio` | Bucket publik (aset proyek berizin) |
| Kategori & Tag Berita | `taksonomi-berita.json` + `.ts` | `kategori_berita`, `tag_berita`, `berita_tag` | — |
| Berita & Referensi | `berita.json` + `.ts` | `berita`, `referensi_berita` | Bucket publik (`featured_image`, `og_image`) |
| Dokumen Legal | `dokumen-legal.json` + `.ts` | `dokumen_legal` | Bucket publik (file berizin) & **privat** (internal) |
| Media Library | `media.json` + `.ts` | `media` | Metadata key object pada bucket publik / privat R2 |
| Kontak Masuk / Prospek | Tipe & validator `.ts` (tidak ditulis ke JSON statis) | `kontak_masuk` | — |
| Pengguna, Sesi & Audit | Skema RBAC `.ts` | `pengguna_admin`, `sesi_admin`, `audit_log` | — |

---

## 5. Dependency Shortlist (Untuk Dipasang Bertahap Mulai Tahap 2+)

*Tidak ada package baru yang dipasang pada Tahap 1.*

| Tahap | Kandidat Package | Kegunaan | Catatan Verifikasi |
|---|---|---|---|
| Tahap 2 | `react-router`, `@react-router/dev`, `@react-router/node`, `@react-router/express` (v8.5.3) | SSR Framework Mode & integrasi Express port 3000 | Perlu sinkronisasi `express` ke `^4.22.2` atau `^5` |
| Tahap 2 | `vite-tsconfig-paths` (atau alias Vite bawaan), `zod` | Validasi skema ketat untuk JSON/form/server input | Ringan, zero-bloat |
| Tahap 2 | `eslint` + `@eslint/js` + `typescript-eslint` *(opsional bila disetujui)* | Linting kode selain `tsc --noEmit` | Verifikasi kompatibilitas TypeScript 7 |
| Tahap 7–8 | `aws4fetch` | Penandatanganan *presigned URL* Cloudflare R2 tanpa Node AWS SDK berat | Kompatibel Workers & Node Web Crypto |
| Tahap 8 | `wrangler` (devDependency) | Local D1/R2 emulation & manajemen migrasi SQL D1 | Versi `^4.x` sesuai peer dependency |
