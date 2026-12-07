# Status Proyek — Website PT Galaksi Mitra Gemilang (GMG)

**Pembaruan Terakhir:** 6 Desember 2026  
**Tahap Berjalan / Terakhir Diselesaikan:** Execute 8 — Admin Subdomain, Auth, Role, dan CMS Inti (Cloudflare D1 & R2)

---

## 1. Ringkasan Kemajuan per Tahap

| Tahap | Nama Tahap | Status | Catatan |
|---|---|---|---|
| Tahap 0 | Fondasi Awal `index.html` | SELESAI | Halaman awal statis `index.html` & `metadata.json` tersedia |
| Tahap 1 | Audit Repository & Keputusan Arsitektur | SELESAI | `docs/audit-awal.md`, `docs/keputusan-arsitektur.md`, `docs/daftar-kebutuhan-konten.md` |
| Tahap 2 | Fondasi Proyek & Design System Global | SELESAI | React Router v8 SSR, Express port 3000, design tokens light/dark, Inter lokal, komponen UI inti, lapisan data JSON+TS |
| Tahap 3 | Public Shell & Halaman Beranda (`/`) | SELESAI | Header, mobile nav drawer aksesibel, Footer 3 kolom, Beranda lengkap (Hero, Kepercayaan sejak 2021, 3 Pilar Layanan, Pendekatan Kerja, CTA), SEO metadata + JSON-LD |
| Tahap 4 | Layanan Kami, Detail Layanan, & Portofolio | SELESAI | `/layanan`, `/layanan/:slug`, `/portofolio/:slug`, preselect query tervalidasi |
| Tahap 5 | Tentang Perusahaan & Halaman Legal | SELESAI | `/tentang` faktual (profil 2021, 3 pilar bisnis, kemitraan lintas industri, area dokumen legal publik terproteksi), draft `/kebijakan-privasi` & `/syarat-ketentuan` (`noindex`), `docs/draf-konten-perusahaan-dan-legal.md` |
| Tahap 6 | Berita, CMS Content Model & SEO Teknis | SELESAI | `/berita`, `/berita/:slug` (`301` redirect `slugLama`, `404` non-published, `BlogPosting` & `BreadcrumbList` JSON-LD), workflow RBAC, `/sitemap.xml`, `/robots.txt`, `/_dev/berita-preview`, `docs/riset-seo-dan-pedoman-editorial.md` |
| Tahap 7 | Hubungi Kami & Penerimaan Prospek | SELESAI | Form `/hubungi-kami`, `/api/kontak` (Origin/CSRF, rate limit, honeypot, duplicate guard, email notifier opsional), `docs/integrasi-kontak-dan-notifikasi.md` |
| **Tahap 8** | **Admin Subdomain, Auth, Role & CMS Inti (D1 & R2)** | **SELESAI (SIAP REVIEW GERBANG)** | Strategi single host-aware (`admin.pt-gmg.com`), skema SQL terversi D1 (`db/migrations/`), adapter D1 terparameterisasi & R2 public/private dengan signature check + presigned URL, auth `scrypt` + bootstrap Super Admin pertama, cookie sesi `HttpOnly`, RBAC default-deny (`viewer`/`editor`/`admin`/`super_admin`), modul `/admin`, `/admin/berita`, `/admin/portofolio`, `/admin/media`, `/admin/pengguna`, `/admin/audit-log`, `noindex, nofollow`, `docs/arsitektur-admin-dan-host.md` |
| Tahap 9–12 | Modul Admin lanjutan, UX Review, QA, Deploy | BELUM DIMULAI | Dikerjakan berurutan satu tahap per giliran |

---

## 2. Berkas Utama yang Dibuat / Diperbarui pada Tahap 8

- **Infrastruktur D1, R2 & Host Routing:** `db/migrations/0001_initial_schema.sql`, `db/migrations/0002_cms_dan_prospek.sql`, `src/lib/cloudflare/d1.ts`, `src/lib/cloudflare/r2.ts`, `src/lib/keamanan/admin-host.ts`, `src/lib/keamanan/admin-route-guard.ts`, `server.ts`, `.env.example`
- **Auth, RBAC, CMS Store & Audit Log:** `src/services/admin-auth.ts`, `src/services/audit-log.ts`, `src/services/cms-store.ts`, `src/services/repository.ts`, `src/pages/api/admin/login/route.ts`, `src/pages/api/admin/logout/route.ts`, `src/pages/api/admin/media-file/route.ts`
- **Antarmuka Panel Admin & Routes:** `src/components/layout/admin-layout.tsx`, `src/pages/admin/login/route.tsx`, `src/pages/admin/dashboard/route.tsx`, `src/pages/admin/berita/route.tsx`, `src/pages/admin/portofolio/route.tsx`, `src/pages/admin/media/route.tsx`, `src/pages/admin/pengguna/route.tsx`, `src/pages/admin/audit-log/route.tsx`, `src/routes.ts`, `src/root.tsx`
- **Dokumentasi & Pengujian:** `docs/arsitektur-admin-dan-host.md`, `tests/unit/admin-rbac-and-cloudflare.test.ts`, `docs/status-proyek.md`

---

## 3. Langkah Berikutnya

Menunggu review dan persetujuan gerbang Tahap 8 sebelum melanjutkan ke **Execute 9 (`GMG-PLAN/execute9.md`)**.
