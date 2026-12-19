# PT Galaksi Mitra Gemilang (GMG) — Dokumentasi Teknis Lengkap

[![React](https://img.shields.io/badge/React-19.0.1-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![React Router](https://img.shields.io/badge/React_Router-8.5.3_SSR-CA4245?logo=reactrouter&logoColor=white)](https://reactrouter.com/)
[![Vite](https://img.shields.io/badge/Vite-8.3.0-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0.2-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Cloudflare D1](https://img.shields.io/badge/Cloudflare_D1-SQLite-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/d1/)

> Dokumentasi teknis menyeluruh untuk situs publik dan portal admin internal **PT Galaksi Mitra Gemilang (GMG)** (`pt-gmg`). Seluruh isi dokumen ini disusun langsung berdasarkan kode sumber aktif pada repositori.

---

## Daftar Isi

1. [Ringkasan Sistem](#1-ringkasan-sistem)
2. [Arsitektur Aplikasi](#2-arsitektur-aplikasi)
3. [Stack Teknologi](#3-stack-teknologi)
4. [Struktur Direktori](#4-struktur-direktori)
5. [Peta Routing Aplikasi](#5-peta-routing-aplikasi)
6. [Skema Database Cloudflare D1](#6-skema-database-cloudflare-d1)
7. [API Cloudflare Worker (`worker.js`)](#7-api-cloudflare-worker-workerjs)
8. [Mesin Sinkronisasi Optimal D1](#8-mesin-sinkronisasi-optimal-d1)
9. [Integrasi Google Apps Script & Google Drive](#9-integrasi-google-apps-script--google-drive)
10. [Integrasi ImageKit.io & Kompresi Gambar WebP](#10-integrasi-imagekitio--kompresi-gambar-webp)
11. [Deteksi Pembaruan UI Otomatis](#11-deteksi-pembaruan-ui-otomatis)
12. [Keamanan, Host-Aware Routing & Matriks RBAC](#12-keamanan-host-aware-routing--matriks-rbac)
13. [Konfigurasi Environment Variables & Secrets](#13-konfigurasi-environment-variables--secrets)
14. [Pengembangan, Build & Pengujian](#14-pengembangan-build--pengujian)
15. [Panduan Deployment Produksi](#15-panduan-deployment-produksi)
16. [Pemecahan Masalah (Troubleshooting)](#16-pemecahan-masalah-troubleshooting)

---

## 1. Ringkasan Sistem

Aplikasi **`gmg-website`** (`v0.1.0`) terdiri dari dua area utama dalam satu basis kode React Router SSR (Express):

- **Situs Web Publik**: Beranda perusahaan, katalog solusi, layanan & detail layanan, portofolio, tentang perusahaan, berita & artikel SEO, formulir kontak, kebijakan privasi, syarat & ketentuan, serta endpoint SEO (`sitemap.xml`, `robots.txt`).
- **Portal Admin Internal**: Dashboard eksekutif, manajemen milestone/pencapaian, keuangan umum (rencana, pemasukan, pengeluaran + bukti ImageKit), rencana anggaran 3 bulan, catatan tim (+ lampiran gambar ImageKit), arsip dokumen Google Drive (file, Google Docs, Google Sheets), daftar periksa legalitas & pajak, database klien & geomarketing, matriks layanan pelanggan (6 lini solusi), database mitra/prinsipal & produk, CMS berita/portofolio/media, manajemen pengguna, log audit, serta pengaturan sistem.

| Atribut Proyek | Nilai di Kode |
| :--- | :--- |
| Nama paket (`package.json`) | `gmg-website` (`private: true`, `type: "module"`) |
| Versi | `0.1.0` |
| Nama metadata (`metadata.json`) | `pt-gmg` |
| Runtime server | Node.js + Express (`server.ts`) port default `3000` (`0.0.0.0`) |
| Mode rendering | SSR aktif (`ssr: true` di `react-router.config.ts`) |
| Bahasa antarmuka | Bahasa Indonesia (`lang="id"`) |
| Tema bawaan | Dark mode (`initialTheme = 'dark'`, cookie-backed via `ThemeProvider`) |
| Endpoint Worker bawaan | `https://web.pt-gmg-id.workers.dev` |
| Database D1 | `database-gmg` (binding: `D1`, ID: `d8b2e011-e16e-4c31-a43f-0dfabb3c9598`) |
| Host admin default | `admin.pt-gmg.com` |

---

## 2. Arsitektur Aplikasi

Seluruh rahasia backend database D1, ImageKit.io, dan Google Apps Script terisolasi di **Cloudflare Worker (`web`)**. Server frontend Express berfungsi sebagai layer SSR React Router, host-aware guard, pengatur header cache HTML, dan proxy API internal.

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                           Browser / Klien Web                              │
│  • React 19 + React Router 8 SPA/SSR + Tailwind CSS 4                      │
│  • ImageCompressionControl (Canvas -> WebP maks 1080px, rasio tetap)       │
│  • AppUpdateGuard (deteksi buildId baru via /api/app-version + auto-sync)  │
│  • D1SmartSyncCoordinator (ETag/304, Delta, Batch Queue, BroadcastChannel) │
└───────────────────┬────────────────────────────────────┬───────────────────┘
                    │ HTTPS (Same-Origin)                │
                    ▼                                    ▼
┌─────────────────────────────────────────┐  ┌───────────────────────────────┐
│  Server Frontend (Express + SSR)        │  │  Penyimpanan Sisi Klien       │
│  server.ts · build/server/index.js      │  │  • localStorage (prefs WebP)  │
│  • evaluateAdminHostRequest()           │  │  • sessionStorage (reload     │
│  • Cache-Control: no-store untuk HTML   │  │    guard cooldown)            │
│  • Proxy /api/admin/* & /api/kontak     │  │  • BroadcastChannel antar-tab │
│  • Versi UI /api/app-version            │  │  • IndexedDB helper           │
└───────────────────┬─────────────────────┘  └───────────────────────────────┘
                    │ HTTPS (Authorization / X-GMG-Admin-Token / JSON)
                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│            Cloudflare Worker `web` (public/code/cloudflare/worker.js)      │
│                     https://web.pt-gmg-id.workers.dev                      │
│  • CORS ketat berbasis env['ALLOWED-ORIGINS']                              │
│  • Autentikasi sesi HMAC + PBKDF2-SHA256 (100.000 iterasi)                 │
│  • Sinkronisasi D1: /api/sinkron/versi, /api/sinkron/batch, ETag, ?sejak=  │
│  • 100% endpoint REST & kolom SQL dalam Bahasa Indonesia (snake_case)      │
└──────────┬─────────────────────────┬──────────────────────────┬────────────┘
           │ Binding `env.D1`        │ HTTPS Basic Auth         │ HTTPS POST
           ▼                         ▼                          ▼
┌─────────────────────┐  ┌────────────────────────┐  ┌───────────────────────┐
│   Cloudflare D1     │  │      ImageKit.io       │  │  Google Apps Script   │
│   database-gmg      │  │  Folder induk default: │  │  public/code/google.gs│
│   21 tabel · 19 idx │  │  /gmg-portal           │  │  • Google Drive CRUD  │
│   11 seed-*.sql     │  │  • /keuangan           │  │  • Google Docs CRUD   │
│   SQLite + FK ON    │  │  • /catatan            │  │  • Google Sheets CRUD │
└─────────────────────┘  └────────────────────────┘  │  • Backup Spreadsheet │
                                                     └───────────────────────┘
```

### Alur Middleware `server.ts`

1. `trust proxy` disetel ke `1` dan header `X-Powered-By` dinonaktifkan.
2. Evaluasi host-aware admin melalui `evaluateAdminHostRequest()` (`src/lib/keamanan/admin-host.ts`):
   - Menggunakan header `x-forwarded-host` (elemen pertama) atau `host`.
   - Jika hostname cocok dengan `ADMIN_SITE_URL` (default `admin.pt-gmg.com`), path `/` di-rewrite ke `/admin`, `/login` ke `/admin/login`, dan path non-`/admin`/`/api/`/`/assets/` diprefiks dengan `/admin`.
   - Jika `NODE_ENV=production` dan `REQUIRE_ADMIN_HOST_IN_PROD=true`, akses `/admin*` dari hostname non-admin diblokir dengan status `404`, `X-Robots-Tag: noindex, nofollow`, dan `Cache-Control: no-store, private`.
3. Aset statis produksi:
   - `/assets/*` → `immutable: true`, `maxAge: '1y'` (aman karena hash filename dari Vite).
   - `build/client/*` → `maxAge: '1h'`, khusus `*.html` dipaksa `no-store, no-cache, must-revalidate, max-age=0`.
4. Middleware anti-cache HTML untuk seluruh permintaan `GET` dokumen (bukan `/assets/`, `/api/`, `/@`, `/node_modules/`), bahkan jika header `Accept` berupa `*/*`.
5. Request handler SSR React Router (`createRequestHandler`).

---

## 3. Stack Teknologi

Diambil langsung dari `package.json`:

### Dependensi Runtime (`dependencies`)

| Paket | Versi | Fungsi Utama |
| :--- | :--- | :--- |
| `react` / `react-dom` | `^19.0.1` | Pustaka UI utama |
| `react-router` / `@react-router/dev` / `express` / `node` | `^8.5.3` | Framework routing, SSR, loaders/actions, proxy API |
| `express` | `^4.21.2` | HTTP server produksi & middleware host/cache |
| `vite` / `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` | Bundler, dev server middleware, asset hashing |
| `@tailwindcss/vite` | `^4.3.3` | Integrasi Tailwind CSS v4 |
| `@fontsource-variable/inter` | `^5.3.1` | Font variabel Inter |
| `lucide-react` | `^0.546.0` | Pustaka ikon antarmuka |
| `motion` | `^12.23.24` | Animasi UI |
| `leaflet` / `@types/leaflet` | `^1.9.4` / `^1.9.23` | Peta interaktif geomarketing klien/mitra |
| `zod` | `^4.6.7` | Validasi skema payload & input |
| `dotenv` | `^17.2.3` | Pemuatan variabel lingkungan dari `.env` |
| `isbot` | `^5.2.5` | Deteksi bot/crawler untuk SSR streaming |
| `@google/genai` | `^2.4.0` | SDK Google GenAI (terdaftar di dependensi) |

### Dependensi Pengembangan (`devDependencies`)

| Paket | Versi | Fungsi Utama |
| :--- | :--- | :--- |
| `typescript` | `^7.0.2` | Pemeriksaan tipe statis (`tsc --noEmit`) |
| `tsx` | `^4.21.0` | Menjalankan `server.ts` & unit test `node:test` |
| `esbuild` | `^0.25.0` | Build/transpilasi cepat |
| `tailwindcss` / `autoprefixer` | `^4.3.3` / `^10.4.21` | Pipeline CSS |
| `@types/node` / `@types/react` / `@types/react-dom` / `@types/express` | `^22` / `^19.3` / `^19.3` / `^4.17` | Definisi tipe TypeScript |

---

## 4. Struktur Direktori

```text
.
├── .env.example                          # Contoh env Integrasi (ImageKit & Google Apps Script)
├── metadata.json                         # Nama, deskripsi, permission & capability aplikasi
├── package.json                          # Skrip & dependensi gmg-website
├── react-router.config.ts                # Konfigurasi appDirectory: 'src', buildDirectory: 'build', ssr: true
├── server.ts                             # Entrypoint Express SSR, host-aware guard & HTML no-cache
├── vite.config.ts                        # Konfigurasi Vite 8 + alias `@` -> `src/`
├── public/
│   ├── README.md                         # Dokumentasi teknis ini
│   ├── assets/                           # Aset media statis
│   ├── gambar/                           # Logo resmi (logo-gold.webp, logo-hitam.webp, logo.ico)
│   └── code/
│       ├── google.gs                     # Bundle tunggal Google Apps Script (1.008 baris)
│       ├── cloudflare/
│       │   ├── PANDUAN-ENV-CLOUDFLARE.md # Panduan ringkas deployment Worker & D1
│       │   ├── schema.sql                # Skema SQL D1/SQLite (21 tabel, 19 indeks, 570 baris)
│       │   ├── worker.js                 # Cloudflare Worker REST API (3.139 baris)
│       │   ├── wrangler.toml             # Konfigurasi Worker `web` & binding `D1` (tanpa secret)
│       │   └── seed-*.sql                # 11 file seed FK-safe & idempotent
│       └── test/
│           └── *.json                    # 11 file JSON sumber kebenaran yang sinkron 1:1 dgn seed-*.sql
├── src/
│   ├── root.tsx                          # Root layout, ThemeProvider, ToastProvider, AppUpdateGuard
│   ├── routes.ts                         # Definisi seluruh route aplikasi
│   ├── config/
│   │   └── env.server.ts                 # Helper getPublicSiteUrl()
│   ├── components/
│   │   ├── feedback/                     # empty-state, error-state, skeleton, toast
│   │   ├── layout/                       # admin-layout, auth-layout, footer, header, page-header, public-layout, sidebar
│   │   ├── shared/                       # app-update-guard, brand-logo, theme-provider
│   │   └── ui/                           # 24 komponen UI (button, card, input, select, date-input, phone-input,
│   │                                     #   currency-input, stepper-input, image-compression-control,
│   │                                     #   image-upload-field, modal, dialog, pagination, dll.)
│   ├── data/                             # Katalog statis & seed frontend (layanan, portofolio, berita, wilayah, dll.)
│   ├── lib/
│   │   ├── cloudflare/                   # d1-sync.ts, d1.ts, r2.ts, worker-client.ts
│   │   ├── keamanan/                     # admin-host.ts, admin-permissions.ts, admin-route-guard.ts, admin-session-client.ts
│   │   ├── peta/                         # map-bounds.ts, map-gesture.ts, map-rotation.ts
│   │   ├── seo/                          # metadata.ts, schema.ts, sitemap.ts
│   │   ├── storage/                      # indexed-db.ts
│   │   ├── tema/                         # theme-logic.ts
│   │   ├── utilitas/                     # app-version-check.ts, image-compression.ts, google-workspace.ts,
│   │   │                                 #   catatan-gambar.ts, cn.ts, combobox.ts, date-input.ts,
│   │   │                                 #   number-input.ts, ringkasan.ts, silent-select.ts, tanggal.ts, textarea-height.ts
│   │   └── validasi/                     # kontak.ts, layanan-query.ts, safe-url.ts
│   ├── pages/
│   │   ├── public/                       # Halaman publik & SEO
│   │   ├── api/                          # API routes server Express/React Router
│   │   ├── admin/                        # Seluruh modul portal admin internal
│   │   └── dev/                          # Halaman pratinjau komponen & berita dev
│   ├── services/                         # Logika bisnis server (admin-auth, audit-log, kontak-handler,
│   │                                     #   email-notifier, rate-limit, repository, geomarketing-logic, dll.)
│   ├── styles/                           # global.css, tokens.css
│   └── types/                            # Definisi tipe TypeScript domain
└── tests/
    └── unit/                             # 35 file unit & integration test (node:test via tsx)
```

---

## 5. Peta Routing Aplikasi

Sumber: `src/routes.ts`

### 5.1 Halaman Publik & SEO

| Path | Modul | Keterangan |
| :--- | :--- | :--- |
| `/` | `pages/public/beranda/route.tsx` | Beranda resmi perusahaan |
| `/katalog-solusi` | `pages/public/katalog-solusi/route.tsx` | Katalog solusi bisnis |
| `/layanan` | `pages/public/layanan/route.tsx` | Daftar layanan GMG |
| `/layanan/:slug` | `pages/public/layanan/detail/route.tsx` | Detail layanan |
| `/portofolio/:slug` | `pages/public/portofolio/detail/route.tsx` | Detail portofolio/proyek |
| `/tentang` | `pages/public/tentang/route.tsx` | Profil perusahaan |
| `/berita` | `pages/public/berita/daftar/route.tsx` | Indeks berita & artikel |
| `/berita/:slug` | `pages/public/berita/detail/route.tsx` | Detail artikel berita |
| `/hubungi-kami` | `pages/public/hubungi-kami/route.tsx` | Halaman & form kontak |
| `/kebijakan-privasi` | `pages/public/kebijakan-privasi/route.tsx` | Kebijakan privasi |
| `/syarat-ketentuan` | `pages/public/syarat-ketentuan/route.tsx` | Syarat & ketentuan |
| `/sitemap.xml` | `pages/public/seo/sitemap.route.ts` | Peta situs XML dinamis |
| `/robots.txt` | `pages/public/seo/robots.route.ts` | Direktif perayap mesin pencari |

### 5.2 API Server Internal (React Router Resource Routes)

| Path | Method | Modul | Fungsi |
| :--- | :--- | :--- | :--- |
| `/api/app-version` | `GET` | `pages/api/app-version/route.ts` | Versi build UI aktif (`buildId`, `startedAtIso`), mendukung `ETag` & `304` |
| `/api/kontak` | `GET`, `POST` | `pages/api/kontak/route.ts` | Penerima & validasi form kontak publik |
| `/api/admin/login` | `GET`, `POST` | `pages/api/admin/login/route.ts` | Login admin, cookie sesi bertanda tangan & token |
| `/api/admin/logout` | `POST` | `pages/api/admin/logout/route.ts` | Pencabutan sesi admin |
| `/api/admin/session` | `GET` | `pages/api/admin/session/route.ts` | Verifikasi & penyegaran sesi admin aktif |
| `/api/admin/d1-sync` | `GET`, `POST` | `pages/api/admin/d1-sync/route.ts` | Proxy sinkronisasi optimal D1 (versi, delta, ETag, batch write) |
| `/api/admin/media/:id` | `GET` | `pages/api/admin/media-file/route.ts` | Akses file media privat admin |
| `/api/admin/dokumen/:id` | `GET` | `pages/api/admin/dokumen-file/route.ts` | Akses file dokumen admin |
| `/api/admin/keuangan-bukti` | `GET`, `POST` | `pages/api/admin/keuangan-bukti/route.ts` | Proxy unggah/kelola bukti keuangan ImageKit |
| `/api/admin/catatan-gambar` | `GET`, `POST` | `pages/api/admin/catatan-gambar/route.ts` | Proxy unggah/kelola lampiran gambar catatan ImageKit |
| `/api/admin/gdrive-apps-script` | `GET`, `POST` | `pages/api/admin/gdrive-apps-script/route.ts` | Proxy aksi Google Apps Script (Drive, Docs, Sheets, Backup) |

### 5.3 Portal Admin Internal

| Kelompok | Path |
| :--- | :--- |
| Autentikasi | `/login` (redirect), `/admin/login` |
| Dashboard | `/admin` |
| Milestone / Pencapaian | `/admin/milestone`, `/admin/milestone/tambah`, `/admin/milestone/ubah/:id`, `/admin/milestone/:id` |
| Keuangan Umum | `/admin/keuangan`, `/admin/keuangan/tambah`, `/admin/keuangan/ubah/:id`, `/admin/keuangan/:id` |
| Rencana Anggaran | `/admin/rencana-keuangan`, `/admin/rencana-keuangan/tambah`, `/admin/rencana-keuangan/ubah/:id` |
| Catatan Tim | `/admin/catatan`, `/admin/catatan/tambah`, `/admin/catatan/ubah/:id`, `/admin/catatan/:id` |
| Dokumen G-Drive | `/admin/dokumen`, `/admin/dokumen/tambah`, `/admin/dokumen/ubah/:id`, `/admin/dokumen/:id` |
| Legalitas & Pajak | `/admin/legalitas` |
| Database Klien & Mitra | `/admin/database`, `/admin/database/klien/tambah`, `/admin/database/klien/:id`, `/admin/database/mitra/tambah`, `/admin/database/mitra/:id` |
| Pelanggan & Prinsipal | `/admin/pelanggan`, `/admin/pelanggan/tambah`, `/admin/principal`, `/admin/principal/tambah` |
| CRM & Operasional | `/admin/crm`, `/admin/penawaran`, `/admin/operasional` |
| CMS & Media | `/admin/berita`, `/admin/portofolio`, `/admin/media` |
| Sistem & Keamanan | `/admin/pengguna`, `/admin/pengguna/tambah`, `/admin/audit-log`, `/admin/pengaturan` |

### 5.4 Rute Pratinjau Pengembangan (`_dev`)

| Path | Modul |
| :--- | :--- |
| `/_dev/design-system` | `pages/dev/design-system/route.tsx` |
| `/_dev/berita-preview` | `pages/dev/berita-preview/route.tsx` |
| `/_dev/berita-preview/:slug` | `pages/dev/berita-preview-detail/route.tsx` |

---

## 6. Skema Database Cloudflare D1

Sumber: `public/code/cloudflare/schema.sql` (`PRAGMA foreign_keys = ON;`, **21 tabel**, **19 indeks**). Seluruh nama tabel dan kolom menggunakan Bahasa Indonesia (`snake_case`).

| # | Tabel | Relasi FK Utama | Keterangan & Constraint Penting |
| :---: | :--- | :--- | :--- |
| 1 | `pengguna` | — | Akun admin; `email UNIQUE`; `peran IN ('viewer','editor','admin','super_admin')`; `aktif IN (0,1)` |
| 2 | `sesi_pengguna` | `id_pengguna -> pengguna(id) CASCADE` | Token hash `UNIQUE`, `kedaluwarsa_pada`, `dicabut_pada`, `petunjuk_ip` |
| 3 | `log_audit` | `id_pelaku -> pengguna(id) SET NULL` | Audit trail aksi admin dengan `detail_json` |
| 4 | `pencapaian` | — | Milestone 4 fase; `status IN ('belum','proses','tercapai')`; `progres_persen` 0–100 |
| 5 | `riwayat_pencapaian` | `id_pencapaian -> pencapaian(id) CASCADE` | Log perubahan status & persentase milestone |
| 6 | `keuangan` | `id_rencana -> keuangan(id) SET NULL` | `jenis IN ('rencana','pemasukan','pengeluaran')`; 7 kategori pos; 3 divisi; kolom bukti ImageKit |
| 7 | `rencana_anggaran` | — | Proyeksi 3 bulan (`tipe IN ('biaya','target_omzet')`; `bulan_1_rp`..`bulan_3_rp`) |
| 8 | `catatan` | `id_penulis -> pengguna(id) SET NULL` | 5 kategori, `disematkan IN (0,1)`, `status IN ('terbuka','selesai','arsip')` |
| 9 | `lampiran_gambar_catatan` | `id_catatan -> catatan(id) CASCADE` | Metadata gambar ImageKit (`url_imagekit`, `id_berkas_imagekit`, `id_media_lokal`) |
| 10 | `dokumen_gdrive` | — | 6 rak arsip; `tipe_dokumen IN ('file','docs','sheets')`; `sumber IN ('lokal','google_apps_script')`; `status_arsip IN ('aktif','verifikasi','arsip')` |
| 11 | `daftar_periksa_legalitas` | — | Checklist legalitas, pajak & perbankan (`status IN ('belum','proses','selesai')`) |
| 12 | `klien` | — | Geomarketing (lat/lng + wilayah ID–desa), 8 kategori, 5 tahap pipeline, kontak perusahaan & PIC |
| 13 | `riwayat_klien` | `id_klien -> klien(id) CASCADE` | Riwayat aktivitas & follow-up klien |
| 14 | `dokumen_terkirim_klien` | `id_klien -> klien(id) CASCADE` | Arsip penawaran/MOU/PO/invoice yang dikirim ke klien |
| 15 | `pelanggan_solusi` | — | Perusahaan pelanggan untuk matriks 6 lini solusi |
| 16 | `layanan_pelanggan` | `id_pelanggan -> pelanggan_solusi(id) CASCADE` | `UNIQUE(id_pelanggan, kunci_layanan)`; 6 lini: `crm`, `hris`, `finance`, `it_produk`, `cetakan`, `printing_mesin` |
| 17 | `riwayat_layanan_pelanggan` | `id_layanan_pelanggan -> layanan_pelanggan(id) CASCADE` | Riwayat kegiatan (`penawaran`, `meeting`, `demo`, `follow_up`, `kunjungan`, `negosiasi`, `lainnya`) & perubahan nilai |
| 18 | `mitra` | — | Prinsipal/vendor; 4 tingkat kemitraan; `status_kerjasama IN ('lead','aktif','prioritas')`; wilayah & koordinat |
| 19 | `produk_mitra` | `id_mitra -> mitra(id) CASCADE` | SKU, spesialisasi (`dms`, `sms`, `hris`, `it_produk`, `cetakan`, `printing_toner`), harga mitra/jual, SLA |
| 20 | `riwayat_mitra` | `id_mitra -> mitra(id) CASCADE`, `id_produk -> produk_mitra(id) SET NULL` | Log pendaftaran, status, produk baru, pembaruan harga, negosiasi, pembelian PO |
| 21 | `dokumen_terkirim_mitra` | `id_mitra -> mitra(id) CASCADE` | Arsip dokumen yang dikirim ke mitra/prinsipal |

### Pasangan File Seed & Data Uji (1:1)

Terdapat **11 file** `public/code/cloudflare/seed-*.sql` yang terverifikasi sinkron 1:1 dengan **11 file** `public/code/test/*.json`:

`catatan`, `dokumen-gdrive`, `keuangan`, `klien`, `layanan-pelanggan`, `legalitas`, `log-audit`, `mitra`, `pencapaian`, `pengguna`, `rencana-anggaran`.

> **Catatan keamanan & fleksibilitas seed**: Seed `seed-catatan.sql`, `seed-log-audit.sql`, `seed-keuangan.sql`, dan `seed-pengguna.sql` menggunakan subquery `(SELECT id FROM ... WHERE id = '...' LIMIT 1)` untuk kolom FK opsional (bernilai `NULL` bila induk belum ada, terhubung otomatis bila sudah ada) serta klausa `ON CONFLICT(id) DO UPDATE SET ...` sehingga aman dijalankan ulang dalam urutan apa pun tanpa merusak lampiran gambar, sesi aktif, atau `kata_sandi_hash` yang sudah ada.

---

## 7. API Cloudflare Worker (`worker.js`)

Sumber: `public/code/cloudflare/worker.js` (**3.139 baris**). Base URL produksi: `https://web.pt-gmg-id.workers.dev`.

### 7.1 Endpoint Publik, Preview & Autentikasi

| Method | Path | Keterangan |
| :--- | :--- | :--- |
| `OPTIONS` | `*` | Preflight CORS berbasis `env['ALLOWED-ORIGINS']` |
| `GET` | `/` | Halaman HTML preview status binding `D1`, daftar tabel + jumlah baris, dan status integrasi (tanpa membuka secret) |
| `GET` | `/api/kesehatan` | Status kesehatan Worker: `database_siap`, `imagekit_siap`, `gdrive_siap` |
| `POST` | `/api/kontak` | Endpoint formulir kontak publik (opsional forward notifikasi email) |
| `POST` | `/api/auth/bootstrap` | Aktivasi akun `super_admin` pertama (otomatis terkunci permanen setelah ada `super_admin` aktif) |
| `POST` | `/api/auth/login` | Login pengguna D1 (`PBKDF2-SHA256`, 100.000 iterasi), cookie `gmg_sesi_admin` (HttpOnly, Secure, SameSite=Lax, TTL 12 jam) |
| `POST` | `/api/auth/logout` | Mencabut sesi aktif di `sesi_pengguna` |
| `GET` | `/api/auth/sesi` | Mengambil info pengguna dari sesi aktif |
| `GET` | `/api/status-integrasi` | Ringkasan kesiapan ImageKit, Google Apps Script, dan provider email (khusus sesi terautentikasi) |

### 7.2 Endpoint Sinkronisasi Optimal D1

| Method | Path | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/api/sinkron/versi?modul=...` | Mengembalikan stempel versi & `diperbarui_terakhir` tiap modul; mendukung `ETag` / `304 Not Modified` |
| `POST` | `/api/sinkron/batch` | Menjalankan batch operasi `upsert`/`hapus` secara atomik via `env.D1.batch` dan mengembalikan versi modul terbaru |

### 7.3 Endpoint REST Modul Admin (9 Modul Sinkron + Pengguna + Audit + Media + G-Drive)

| Modul | Method | Path | Catatan |
| :--- | :--- | :--- | :--- |
| Pengguna | `GET`, `POST` | `/api/pengguna` | Daftar & tambah pengguna admin |
| Pengguna | `PUT`, `PATCH`, `DELETE` | `/api/pengguna/:id` | Ubah & hapus pengguna |
| Log Audit | `GET` | `/api/log-audit` | Riwayat log aktivitas admin |
| Pencapaian | `GET`, `POST` | `/api/pencapaian` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Pencapaian | `PUT`, `PATCH`, `DELETE` | `/api/pencapaian/:id` | Update & hapus milestone |
| Pencapaian Riwayat | `POST` | `/api/pencapaian/:id/riwayat` | Tambah log progres milestone |
| Keuangan | `GET`, `POST` | `/api/keuangan` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Keuangan | `GET`, `PUT`, `PATCH`, `DELETE` | `/api/keuangan/:id` | Detail, ubah & hapus transaksi |
| Rencana Anggaran | `GET`, `POST` | `/api/rencana-anggaran` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Rencana Anggaran | `PUT`, `PATCH`, `DELETE` | `/api/rencana-anggaran/:id` | Ubah & hapus pos anggaran |
| Catatan | `GET`, `POST` | `/api/catatan` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Catatan | `PUT`, `PATCH`, `DELETE` | `/api/catatan/:id` | Ubah & hapus catatan |
| ImageKit | `POST` | `/api/media/imagekit/upload` | Unggah gambar (batas 5 MB; JPEG/PNG/WebP/GIF) |
| ImageKit | `DELETE` | `/api/media/imagekit/hapus` | Hapus berkas di ImageKit berdasarkan `fileId` |
| Dokumen G-Drive | `GET`, `POST` | `/api/dokumen-gdrive` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Dokumen G-Drive | `PUT`, `PATCH`, `DELETE` | `/api/dokumen-gdrive/:id` | Ubah & hapus metadata arsip G-Drive |
| Proxy G-Drive | `POST` | `/api/gdrive` | Meneruskan aksi ke `GOOGLE-APPS-SCRIPT-URL` |
| Legalitas | `GET` | `/api/legalitas` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Legalitas | `PUT`, `PATCH` | `/api/legalitas/:id` | Perbarui status/catatan checklist legalitas |
| Klien | `GET`, `POST` | `/api/klien` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Klien | `PUT`, `PATCH`, `DELETE` | `/api/klien/:id` | Ubah & hapus data klien |
| Klien Sub-Resource | `POST` | `/api/klien/:id/riwayat` | Tambah riwayat aktivitas klien |
| Klien Sub-Resource | `POST` | `/api/klien/:id/dokumen` | Tambah metadata dokumen terkirim klien |
| Layanan Pelanggan | `GET`, `POST` | `/api/layanan-pelanggan` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Layanan Pelanggan | `DELETE` | `/api/layanan-pelanggan/:id` | Hapus entri matriks layanan pelanggan |
| Mitra / Prinsipal | `GET`, `POST` | `/api/mitra` | Mendukung `ETag`/`304` & `?sejak=ISO` |
| Mitra / Prinsipal | `DELETE` | `/api/mitra/:id` | Hapus mitra |

### 7.4 Header CORS yang Diizinkan & Diekspos

```text
Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization, X-GMG-Admin-Token, X-Bootstrap-Token, If-None-Match, X-GMG-Sync-Version
Access-Control-Expose-Headers: ETag, X-GMG-Sync-Version, X-GMG-Delta-Count, X-GMG-Cache-State
Access-Control-Allow-Credentials: true
```

---

## 8. Mesin Sinkronisasi Optimal D1

Diimplementasikan di `src/lib/cloudflare/d1-sync.ts`, `src/pages/api/admin/d1-sync/route.ts`, dan `public/code/cloudflare/worker.js` agar beban baca/tulis D1 tetap hemat kuota namun terasa realtime.

| Mekanisme | Konstanta / Endpoint | Perilaku |
| :--- | :--- | :--- |
| **Versi ringan & `ETag`/`304`** | `GET /api/sinkron/versi` & header `If-None-Match` | Worker mengembalikan `304 Not Modified` bila data modul tidak berubah (nol transfer payload ulang). |
| **Delta Sync** | `?sejak=<ISO_TIMESTAMP>` | Pada seluruh 9 modul koleksi, klien hanya menarik baris yang diperbarui setelah snapshot terakhir, lalu digabung via `mergeDeltaRecords()`. |
| **Deduplikasi In-Flight GET** | `inFlightGets` (`Map`) | Request paralel ke modul & parameter yang sama berbagi 1 `Promise`. |
| **Throttling cek versi** | `DEFAULT_D1_MIN_CHECK_INTERVAL_MS = 15_000` | Mencegah request cek versi berulang dalam 15 detik; otomatis berhenti saat tab tersembunyi atau offline. |
| **Polling latar adaptif** | `DEFAULT_D1_VISIBLE_POLL_INTERVAL_MS = 60_000` | Cek versi hanya saat tab aktif (`visibilityState === 'visible'`), plus pemicu `focus` & `online`. |
| **Coalesced Push Queue** | `DEFAULT_D1_PUSH_DEBOUNCE_MS = 250` | `coalesceMutationQueue()` menggabungkan mutasi berurutan untuk `(modul, recordId)` yang sama: `upsert + upsert -> 1 upsert merged`, `upsert + hapus -> 1 hapus`, `hapus + upsert -> 1 upsert`. Maks. 50 operasi per batch via `POST /api/sinkron/batch`. |
| **Retry aman** | Status `5xx` / `0` / `429` | Mutasi yang gagal sementara dikembalikan ke antrean untuk dikirim ulang. |
| **Sinkronisasi antar-tab** | `BroadcastChannel('gmg_d1_sync_channel_v1')` | Perubahan lokal di satu tab langsung memberi tahu tab lain tanpa request tambahan ke D1. |
| **Update versi tanpa GET ulang** | Respons `POST /api/sinkron/batch` | Server mengembalikan peta `versi` terbaru agar cache metadata klien langsung segar. |

Daftar 9 modul valid (`D1_SYNC_MODULES`): `pencapaian`, `keuangan`, `rencana_anggaran`, `catatan`, `dokumen_gdrive`, `legalitas`, `klien`, `layanan_pelanggan`, `mitra`.

---

## 9. Integrasi Google Apps Script & Google Drive

Sumber: `public/code/google.gs` (**1.008 baris**). Disalin langsung ke editor Google Apps Script (`Code.gs`), dideploy sebagai **Web App** (`Execute as: Me`, `Who has access: Anyone`).

### Daftar Aksi (`action`) yang Didukung

| Kategori | Aksi (`GET`) | Aksi (`POST`) |
| :--- | :--- | :--- |
| Diagnostik | `ping` | `ping` |
| Folder & File Drive | `list` | `list`, `get`, `create_folder`, `upload`, `rename`, `move`, `delete` |
| Google Docs | — | `create_doc`, `read_doc`, `update_doc` |
| Google Sheets | — | `create_sheet`, `read_sheet`, `update_sheet` |
| ImageKit Helper | `imagekit_status` | `imagekit_status`, `imagekit_auth`, `imagekit_delete` |
| Backup Spreadsheet | — | `backup_list`, `backup_replace` |

### Konfigurasi & Batasan Penting

- Batas unggah Google Drive: `10 MB` (`MAX_UPLOAD_BYTES = 10 * 1024 * 1024`).
- Folder induk default (bila `GOOGLE-DRIVE-FOLDER-ID` kosong): `GMG Portal G-Drive` (dibuat otomatis jika belum ada).
- Regex validasi URL Apps Script di Worker: `/^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/`.
- Jika `GMG_SHARED_TOKEN` diisi di Script Properties, setiap permintaan wajib menyertakan token yang cocok (dibandingkan secara timing-safe).
- MIME yang diizinkan untuk unggah: PDF, DOC/DOCX, XLSX, PPTX, TXT, CSV, PNG, JPEG, WebP, GIF.

---

## 10. Integrasi ImageKit.io & Kompresi Gambar WebP

Sumber: `src/lib/utilitas/image-compression.ts` dan `src/components/ui/image-compression-control.tsx`.

| Parameter | Default / Rentang | Keterangan |
| :--- | :--- | :--- |
| Kunci penyimpanan preferensi | `gmg_imagekit_compression_prefs_v1` | Tersinkron di `localStorage` & event `gmg:image-compression-prefs-change` |
| Status default | `enabled: true` | Dapat dihidupkan/dimatikan lewat `ImageCompressionControl` |
| Batas dimensi sisi terpanjang | Default `1080px` (`480px` – `1920px`) | Rasio aspek asli dijaga 100%, **tidak pernah upscale** gambar kecil |
| Kualitas WebP (seekbar) | Default `82%` (`50%` – `95%`) | Dikonversi ke float `0.50` – `0.95` pada `canvas.toBlob('image/webp', q)` |
| Format yang dikompresi | `image/jpeg`, `image/jpg`, `image/png`, `image/webp` | GIF/format animasi dipertahankan asli (`unsupported_format`) |
| Proteksi ukuran file | `kept_original_smaller` | Bila gambar tidak di-resize dan hasil WebP tidak lebih kecil, file asli dipertahankan |
| Orientasi EXIF | `createImageBitmap(..., { imageOrientation: 'from-image' })` | Mencegah foto kamera terbalik saat dirender ke Canvas |
| Batas unggah di Worker | `5 MB` (`BATAS_UNGGAH_GAMBAR_BYTE`) | Subfolder `/keuangan` dan `/catatan` dibuat otomatis di bawah `IMAGEKIT-UPLOAD-FOLDER` |

---

## 11. Deteksi Pembaruan UI Otomatis

Sumber: `src/components/shared/app-update-guard.tsx`, `src/lib/utilitas/app-version-check.ts`, dan `src/pages/api/app-version/route.ts`.

1. **Penentuan `buildId` di server (`/api/app-version`)**:
   - Prioritas: `APP_BUILD_ID` → `CF_PAGES_COMMIT_SHA` → `K_REVISION` → hash SHA-1 (12 karakter) dari daftar file `.js`/`.css` di `build/client/assets` → fallback dev `dev-<timestamp>`.
   - Mengembalikan header `ETag: "<buildId>"`, `X-GMG-Build-Id`, dan `Cache-Control: no-store`.
2. **Pemicu pengecekan di klien (`AppUpdateGuard`, terpasang di `src/root.tsx`)**:
   - Saat mount pertama (`force: true`), setiap perpindahan rute (`location.pathname`, di-throttle **25 detik**), `visibilitychange` (visible), `focus`, `online`, polling berkala setiap **90 detik** (hanya saat tab aktif), serta event manual `gmg:app-update-check-now`.
3. **Pengalaman pengguna saat build baru terdeteksi**:
   - Banner notifikasi tampil di sudut kanan atas (`fixed right-4 top-4 z-50`) agar tidak menutupi action bar form di bagian bawah.
   - Mengklik tautan internal (`<a>`) mana pun secara otomatis memanggil `forceRefreshToLatestUi(nextUrl)`: membersihkan `CacheStorage` bila ada lalu melakukan navigasi penuh ke bundle terbaru.
4. **Auto-recovery error chunk usang**:
   - Menangkap `vite:preloadError`, `unhandledrejection`, dan `error` terkait gagal memuat dynamic import / CSS chunk.
   - Dilindungi cooldown `15 detik` (`sessionStorage: gmg_ui_auto_reload_guard_v1`) agar tidak terjadi loop reload.

---

## 12. Keamanan, Host-Aware Routing & Matriks RBAC

### 12.1 Autentikasi & Sesi

- **Server Express (`src/services/admin-auth.ts`)**:
  - Cookie: `gmg_admin_session` | Header: `x-gmg-admin-token` | TTL: `8 jam`.
  - Penandatanganan sesi memakai `process.env['SESSION-SECRET']` (fallback sementara ke `process.env.SESSION_SECRET`, lalu secret acak persisten di `os.tmpdir()/gmg-admin-session-secret.hex` bila belum disetel).
  - Verifikasi kata sandi mendukung `pbkdf2_sha256` (100.000 iterasi) dan `scrypt`.
  - Rate limiter login (`SlidingWindowRateLimiter`): maksimal **8 percobaan / 15 menit**.
  - Panjang kata sandi minimum (`MIN_ADMIN_PASSWORD_LENGTH`): `12` karakter (server Express).
- **Cloudflare Worker (`public/code/cloudflare/worker.js`)**:
  - Cookie: `gmg_sesi_admin` (`HttpOnly; Secure; SameSite=Lax`) | TTL: `12 jam`.
  - Penandatanganan HMAC-SHA256 menggunakan `env['SESSION-SECRET']`.
  - Hash kata sandi `PBKDF2-SHA256` (`100.000` iterasi).
  - Pemeriksaan izin berbasis `HAK_AKSES` di Worker dan `ROLE_PERMISSIONS` di frontend/server Express.

### 12.2 Matriks Hak Akses (RBAC) — Portal Express (`src/lib/keamanan/admin-permissions.ts`)

| Domain / Aksi | `viewer` | `editor` | `admin` | `super_admin` |
| :--- | :---: | :---: | :---: | :---: |
| `dashboard:view` | ✅ | ✅ | ✅ | ✅ |
| `berita:read` | ✅ | ✅ | ✅ | ✅ |
| `berita:write_draft` | — | ✅ | ✅ | ✅ |
| `berita:publish` | — | — | ✅ | ✅ |
| `portofolio:read` | ✅ | ✅ | ✅ | ✅ |
| `portofolio:write` | — | ✅ | ✅ | ✅ |
| `portofolio:publish` | — | — | ✅ | ✅ |
| `media:read_public` | ✅ | ✅ | ✅ | ✅ |
| `media:upload_public` | — | ✅ | ✅ | ✅ |
| `media:access_private` | — | — | ✅ | ✅ |
| `kontak:read` | — | — | ✅ | ✅ |
| `audit:read` | — | — | ✅ | ✅ |
| `crm:read_own` / `crm:write` | — | ✅ | ✅ | ✅ |
| `crm:read_all` | — | — | ✅ | ✅ |
| `pricing:submit` | — | ✅ | ✅ | ✅ |
| `pricing:approve` | — | — | ✅ | ✅ |
| `finance:read` / `finance:write` | — | — | ✅ | ✅ |
| `operations:read` | ✅ | ✅ | ✅ | ✅ |
| `operations:write` | — | — | ✅ | ✅ |
| `notes:read` | ✅ | ✅ | ✅ | ✅ |
| `notes:write` | — | ✅ | ✅ | ✅ |
| `filing:read` | ✅ | ✅ | ✅ | ✅ |
| `filing:write` | — | ✅ | ✅ | ✅ |
| `users:manage` | — | — | — | ✅ |
| `settings:manage` | — | — | — | ✅ |

> Di **Cloudflare Worker (`HAK_AKSES`)**: `viewer` dapat `baca:*` untuk 9 modul operasional; `editor` menambah `tulis:` pada `pencapaian`, `catatan`, `dokumen_gdrive`, `klien`, `layanan_pelanggan`, `mitra`; `admin` menambah `baca:log_audit` serta `tulis:` pada `keuangan`, `rencana_anggaran`, `legalitas`; `super_admin` memiliki wildcard `*`.

---

## 13. Konfigurasi Environment Variables & Secrets

> **Aturan keamanan**: Jangan pernah menaruh nilai secret/private key di dalam `wrangler.toml`, kode sumber, atau repositori Git.

### 13.1 Cloudflare Worker (`web`) — Binding & Variabel Wajib

| Nama | Jenis | Keterangan |
| :--- | :--- | :--- |
| `D1` | **D1 Binding** (di tab *Bindings*) | Hubungkan ke database `database-gmg` (ID: `d8b2e011-e16e-4c31-a43f-0dfabb3c9598`) |
| `SESSION-SECRET` | **Secret** | Teks acak panjang untuk tanda tangan HMAC sesi |
| `IMAGEKIT-PRIVATE-KEY` | **Secret** | Private key ImageKit.io untuk unggah dan hapus gambar |
| `GOOGLE-APPS-SCRIPT-URL` | **Secret** | URL Web App Google Apps Script (`https://script.google.com/macros/s/.../exec`) |
| `ALLOWED-ORIGINS` | **Text** (Non-secret) | Daftar origin yang diizinkan dipisah koma (mis. `https://pt-gmg.vercel.app,https://pt-gmg.com,https://admin.pt-gmg.com,https://web.pt-gmg-id.workers.dev,http://localhost:3000`) |
| `IMAGEKIT-PUBLIC-KEY` | **Text** (Non-secret) | Public key ImageKit.io |
| `IMAGEKIT-URL-ENDPOINT` | **Text** (Non-secret) | Endpoint URL ImageKit.io (mis. `https://ik.imagekit.io/<id_anda>`) |
| `IMAGEKIT-UPLOAD-FOLDER` | **Text** (Non-secret) | Folder induk unggah ImageKit (default `/gmg-portal`; subfolder `/keuangan` & `/catatan` otomatis) |

### 13.2 Cloudflare Worker (`web`) — Variabel Opsional

| Nama | Jenis | Keterangan |
| :--- | :--- | :--- |
| `GOOGLE-DRIVE-FOLDER-ID` | Text / Secret | ID folder induk Google Drive khusus (jika kosong, Apps Script membuat folder `GMG Portal G-Drive`) |
| `GOOGLE_APPS_SCRIPT_TOKEN` | Secret | Token bersama tambahan jika `GMG_SHARED_TOKEN` aktif di Apps Script |
| `ADMIN_BOOTSTRAP_TOKEN` | Secret | Token sekali pakai untuk memproteksi `/api/auth/bootstrap` |
| `EMAIL_PROVIDER_API_KEY` | Secret | API key provider email notifikasi formulir kontak |
| `EMAIL_PROVIDER_ENDPOINT` | Text | Endpoint HTTPS provider email |
| `CONTACT_FROM_EMAIL` | Text | Alamat pengirim email kontak |
| `CONTACT_NOTIFY_EMAIL` | Text | Alamat penerima notifikasi kontak |

### 13.3 Google Apps Script — Script Properties (`Project Settings -> Script Properties`)

| Properti | Wajib / Opsional | Keterangan |
| :--- | :--- | :--- |
| `GOOGLE-DRIVE-FOLDER-ID` | Opsional | ID folder induk Google Drive |
| `GMG_SHARED_TOKEN` | Opsional | Token otorisasi timing-safe yang dicocokkan dengan Worker/Server |
| `GMG_EMBED_ACCESS` | Opsional | `PRIVATE` (default), `ANYONE_VIEW`, atau `ANYONE_EDIT` |
| `GMG_MIRROR_SHEET_ID` | Opsional | ID Spreadsheet backup tabel admin |
| `IMAGEKIT-PRIVATE-KEY` / `PUBLIC-KEY` / `URL-ENDPOINT` | Opsional | Diperlukan hanya jika aksi `imagekit_*` dipanggil melalui Apps Script |

### 13.4 Server Frontend (Express / SSR) — Variabel yang Dibaca Kode

| Variabel | Keterangan |
| :--- | :--- |
| `PORT` | Port server HTTP (default `3000`) |
| `NODE_ENV` | `development` atau `production` |
| `SITE_URL` / `APP_URL` | URL publik utama untuk canonical & SEO (fallback `https://pt-gmg.com`) |
| `ADMIN_SITE_URL` | Hostname khusus portal admin (default `admin.pt-gmg.com`) |
| `REQUIRE_ADMIN_HOST_IN_PROD` | Jika `true` saat produksi, memblokir `/admin*` di luar host admin (`404`) |
| `CLOUDFLARE_WORKER_URL` / `VITE_CLOUDFLARE_WORKER_URL` | URL Cloudflare Worker (default `https://web.pt-gmg-id.workers.dev`) |
| `SESSION-SECRET` *(fallback `SESSION_SECRET`)* | Secret penandatangan cookie sesi admin lokal server |
| `ADMIN_BOOTSTRAP_TOKEN` | Token bootstrap admin server |
| `GOOGLE_APPS_SCRIPT_TOKEN` | Token untuk route proxy `/api/admin/gdrive-apps-script` |
| `APP_BUILD_ID` / `CF_PAGES_COMMIT_SHA` / `K_REVISION` | Override eksplisit `buildId` untuk `/api/app-version` |
| `DATA_SOURCE_MODE` | Mode sumber data (`d1` untuk mode D1 langsung) |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `CLOUDFLARE_API_TOKEN` | Akses D1 REST API langsung (`src/lib/cloudflare/d1.ts`, `prospek-repository.ts`) |
| `CLOUDFLARE_R2_PUBLIC_BUCKET`, `CLOUDFLARE_R2_PRIVATE_BUCKET`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_PUBLIC_BASE_URL` | Konfigurasi opsional Cloudflare R2 (`src/lib/cloudflare/r2.ts`) |
| `EMAIL_PROVIDER_API_KEY`, `EMAIL_PROVIDER_ENDPOINT`, `CONTACT_FROM_EMAIL`, `CONTACT_NOTIFY_EMAIL` | Notifikasi email kontak server (`src/services/email-notifier.ts`) |

---

## 14. Pengembangan, Build & Pengujian

### Skrip `package.json`

| Perintah | Aksi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan SSR (`tsx server.ts`) di port `3000` |
| `npm run build` | Membangun bundel produksi klien & server (`react-router build` -> `build/`) |
| `npm start` | Menjalankan server produksi (`NODE_ENV=production node server.ts`) |
| `npm run typecheck` | Menjalankan `react-router typegen && tsc --noEmit` |
| `npm run lint` | Menjalankan `react-router typegen && tsc --noEmit` |
| `npm test` | Menjalankan seluruh unit test (`tsx --test tests/unit/*.test.ts`) |
| `npm run clean` | Menghapus artefak `build`, `dist`, `.react-router`, `server.js` |

### Daftar 35 File Pengujian (`tests/unit/`)

| Kelompok | File Test |
| :--- | :--- |
| Sinkronisasi, Migrasi & Integrasi | `d1-sync.test.ts`, `migrasi-sql-dan-integrasi.test.ts`, `google-workspace.test.ts`, `local-portal-db.test.ts`, `data-layer.test.ts`, `blueprint-portal.test.ts` |
| Keamanan & Autentikasi | `admin-rbac-and-cloudflare.test.ts`, `kontak-and-security.test.ts`, `pelanggan-and-bypass.test.ts` |
| Media, Kompresi & Pembaruan UI | `image-compression.test.ts`, `catatan-gambar.test.ts`, `app-version-check.test.ts`, `hydration-safety.test.ts`, `theme-sync.test.ts` |
| Peta & Geomarketing | `geomarketing.test.ts`, `map-bounds.test.ts`, `map-gesture.test.ts`, `map-rotation.test.ts`, `address-helpers.test.ts` |
| SEO, Konten & Halaman Publik | `berita-and-seo.test.ts`, `seo-and-schema.test.ts`, `layanan-and-portofolio.test.ts`, `tentang-and-legal.test.ts` |
| Database & Logika Bisnis | `database-detail-helpers.test.ts`, `database-import-export.test.ts`, `database-tabs.test.ts`, `principal-logic.test.ts` |
| Komponen & Input UI | `components-exports.test.ts`, `combobox.test.ts`, `date-input.test.ts`, `number-input.test.ts`, `phone-input.test.ts`, `ringkasan-ui.test.ts`, `silent-select.test.ts`, `textarea-height.test.ts` |

Menjalankan pengujian parsial dengan cepat:

```bash
npx tsx --test tests/unit/d1-sync.test.ts tests/unit/migrasi-sql-dan-integrasi.test.ts
```

---

## 15. Panduan Deployment Produksi

### Langkah 1 — Jalankan Skema & Seed ke Cloudflare D1 (`database-gmg`)

```bash
cd public/code/cloudflare
npx wrangler d1 execute database-gmg --remote --file=schema.sql
npx wrangler d1 execute database-gmg --remote --file=seed-pengguna.sql
npx wrangler d1 execute database-gmg --remote --file=seed-pencapaian.sql
npx wrangler d1 execute database-gmg --remote --file=seed-keuangan.sql
npx wrangler d1 execute database-gmg --remote --file=seed-rencana-anggaran.sql
npx wrangler d1 execute database-gmg --remote --file=seed-catatan.sql
npx wrangler d1 execute database-gmg --remote --file=seed-dokumen-gdrive.sql
npx wrangler d1 execute database-gmg --remote --file=seed-legalitas.sql
npx wrangler d1 execute database-gmg --remote --file=seed-klien.sql
npx wrangler d1 execute database-gmg --remote --file=seed-layanan-pelanggan.sql
npx wrangler d1 execute database-gmg --remote --file=seed-mitra.sql
npx wrangler d1 execute database-gmg --remote --file=seed-log-audit.sql
```

### Langkah 2 — Atur Secrets di Cloudflare Worker (`web`)

```bash
npx wrangler secret put SESSION-SECRET
npx wrangler secret put IMAGEKIT-PRIVATE-KEY
npx wrangler secret put GOOGLE-APPS-SCRIPT-URL
# Opsional bila dipakai:
npx wrangler secret put GOOGLE-DRIVE-FOLDER-ID
npx wrangler secret put GOOGLE_APPS_SCRIPT_TOKEN
```

Pastikan variabel teks non-secret (`ALLOWED-ORIGINS`, `IMAGEKIT-PUBLIC-KEY`, `IMAGEKIT-URL-ENDPOINT`, `IMAGEKIT-UPLOAD-FOLDER`) sudah terisi di `wrangler.toml` atau Dashboard Cloudflare → Workers → **web** → **Settings → Variables and Secrets**, serta binding **`D1`** terhubung ke `database-gmg`.

### Langkah 3 — Deploy Cloudflare Worker & Uji Kesehatan

```bash
npx wrangler deploy
curl -sS https://web.pt-gmg-id.workers.dev/api/kesehatan
```

Periksa respons JSON memastikan `database_siap: true`, `imagekit_siap: true`, dan `gdrive_siap: true`.

### Langkah 4 — Aktivasi Super Admin Pertama (Jika DB Kosong)

Jika belum ada akun `super_admin` aktif di tabel `pengguna`, panggil sekali:

```bash
curl -X POST https://web.pt-gmg-id.workers.dev/api/auth/bootstrap \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@domain-anda.com","nama_lengkap":"Nama Direktur","kata_sandi":"<minimal_12_karakter>"}'
```

### Langkah 5 — Build & Jalankan Aplikasi Frontend

```bash
npm run build
npm start
```

---

## 16. Pemecahan Masalah (Troubleshooting)

| Gejala | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| Error `FOREIGN KEY constraint failed` saat impor seed SQL | Urutan impor seed mendahului tabel induk | Gunakan file `seed-*.sql` terbaru di `public/code/cloudflare/` yang sudah FK-safe (`SELECT id ... LIMIT 1` & `ON CONFLICT DO UPDATE`). |
| CORS ditolak saat memanggil Worker dari domain web | Origin belum ada di `ALLOWED-ORIGINS` | Tambahkan domain persis (tanpa slash akhir) dipisah koma pada variabel `ALLOWED-ORIGINS` di Cloudflare Worker. |
| Sesi Worker langsung invalid setelah restart / lintas request | `SESSION-SECRET` belum diisi di Secrets Worker | Atur secret `SESSION-SECRET` di Dashboard Cloudflare Worker atau via `npx wrangler secret put SESSION-SECRET`. |
| Error folder Google Drive tidak ditemukan | `GOOGLE-DRIVE-FOLDER-ID` salah atau belum dibagikan ke akun Apps Script | Periksa nilai `GOOGLE-DRIVE-FOLDER-ID` di Script Properties Google Apps Script dan pastikan akun `Execute as: Me` memiliki akses ke folder tersebut. |
| Status `gdrive_siap: false` di `/api/kesehatan` | `GOOGLE-APPS-SCRIPT-URL` tidak sesuai pola `/macros/s/.../exec` | Pastikan memakai URL deployment Web App berakhiran `/exec`, bukan URL editor `/edit`. |
| Unggahan gambar gagal di `/api/media/imagekit/upload` | Ukuran > 5 MB, MIME tidak didukung, atau `IMAGEKIT-PRIVATE-KEY` kosong | Aktifkan kompresi WebP (`ImageCompressionControl`), pastikan format JPEG/PNG/WebP/GIF, dan cek secret ImageKit di Worker. |
| Browser masih memuat tampilan lama setelah deploy | Cache aset/chunk sebelum rilis baru | Pastikan `AppUpdateGuard` aktif di `src/root.tsx`, `/api/app-version` mengembalikan `buildId` baru, dan respons HTML mengirim `Cache-Control: no-store`. |
