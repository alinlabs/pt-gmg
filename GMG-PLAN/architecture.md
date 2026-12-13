# ARSITEKTUR APLIKASI GMG

## 1. Arah arsitektur awal

Baseline yang direkomendasikan untuk memenuhi SSR/SEO dan struktur folder yang diminta:

- React + TypeScript.
- React Router Framework Mode dengan server-side rendering (SSR).
- Vite sebagai toolchain melalui integrasi React Router.
- Tailwind CSS untuk styling berbasis token dan konsistensi.
- **Lapisan data sementara (Tahap Awal):** data statis terstruktur dalam berkas **`.json`** yang dibungkus/didukung oleh modul **TypeScript (`.ts`)** (tipe domain, validasi skema, dan antarmuka *repository/service* asinkron) agar migrasi ke database nantinya berjalan mulus tanpa mengubah UI.
- **Target database produksi:** **Cloudflare D1** (SQLite serverless dengan migrasi SQL terversi).
- **Target object storage:** **Cloudflare R2** (pemisahan bucket publik untuk aset media dan bucket privat untuk dokumen legal/internal).
- Vercel atau Cloudflare-compatible deployment sesuai hasil audit hosting di Tahap 1.

**Ini baseline, bukan dogma.** Tahap 1 harus memeriksa repository dan dokumentasi terkini. Bila project sudah punya stack yang baik, jangan migrasi hanya demi mengikuti rekomendasi ini. Bila integrasi yang dipilih tidak kompatibel, ajukan keputusan arsitektur berbasis bukti sebelum coding.

## 2. Mengapa React Router Framework Mode

Persyaratan pengguna menginginkan `src/pages/public/...`, `src/pages/admin/...`, dan `src/components/`. React Router Framework Mode menyediakan konfigurasi `appDirectory` yang dapat menunjuk ke `src`, serta route config yang memetakan URL ke route module. Dengan demikian, `src/routes.ts` bisa mendefinisikan URL dan modul route dapat diletakkan di `src/pages/...` tanpa memindahkan semua kode ke struktur default `app/`.

SSR membantu HTML awal, meta tags, dan akses konten berita oleh crawler. Vercel mempunyai dukungan deployment React Router dengan SSR dan preset khusus. Pastikan versi paket dan integrasi terkini sebelum implementasi.

## 3. Struktur direktori sasaran

Sesuaikan dengan hasil audit, jangan memaksakan seluruh file bila tidak dibutuhkan:

```text
.
├── public/
│   ├── favicon.svg
│   ├── images/
│   └── fonts/                    # bila font disimpan sendiri
├── src/
│   ├── root.tsx                  # document shell React Router
│   ├── routes.ts                 # deklarasi route URL -> route module
│   ├── styles/
│   │   ├── global.css
│   │   └── tokens.css
│   ├── components/
│   │   ├── ui/                   # button, input, dialog, dropdown, tabs, dll.
│   │   ├── layout/               # header, footer, navigasi, sidebar, container
│   │   ├── feedback/             # toast, loading, empty state, error state
│   │   └── shared/               # elemen global lintas halaman
│   ├── pages/
│   │   ├── public/
│   │   │   ├── beranda/
│   │   │   │   ├── route.tsx
│   │   │   │   └── sections/
│   │   │   ├── layanan/
│   │   │   │   ├── route.tsx
│   │   │   │   ├── detail/
│   │   │   │   └── sections/
│   │   │   ├── tentang/
│   │   │   ├── berita/
│   │   │   │   ├── daftar/
│   │   │   │   └── detail/
│   │   │   ├── portofolio/
│   │   │   ├── hubungi-kami/
│   │   │   └── kebijakan/
│   │   └── admin/
│   │       ├── login/
│   │       ├── dashboard/
│   │       ├── berita/
│   │       ├── portofolio/
│   │       ├── layanan/
│   │       ├── kontak-masuk/
│   │       ├── media/
│   │       ├── dokumen-legal/
│   │       ├── pengguna/
│   │       └── pengaturan/
│   ├── data/                     # data statis sementara (*.json) + loader/schema/adapter (*.ts)
│   ├── services/                 # use-case & interface repository (JSON/TS -> Cloudflare D1/R2)
│   ├── lib/
│   │   ├── cloudflare/           # adapter Cloudflare D1 & R2 saat integrasi aktif
│   │   ├── keamanan/
│   │   ├── seo/
│   │   ├── validasi/
│   │   └── utilitas/
│   ├── hooks/
│   ├── types/
│   └── config/
├── db/
│   ├── migrations/               # migrasi SQL terversi untuk Cloudflare D1
│   ├── seed/                     # hanya data demonstrasi non-produksi
│   └── tests/                    # pengujian query/migrasi/otorisasi data
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
│   ├── keputusan-arsitektur.md
│   ├── setup-lokal.md
│   └── status-proyek.md
├── .env.example
├── package.json
├── react-router.config.ts
├── vite.config.ts
└── README.md
```

### Catatan konfigurasi

- `react-router.config.ts` perlu mengatur `appDirectory: "src"` jika stack ini dipakai.
- `src/routes.ts` menjadi deklarasi route config.
- Route modules dapat dirujuk dengan path yang sesuai konfigurasi React Router.
- Jangan mengaktifkan SPA-only mode bila SSR diperlukan untuk halaman konten/SEO.
- Terapkan Vercel preset yang sesuai dengan versi resmi ketika deploy.
- Periksa cara kerja subdomain sebelum memilih single project host-aware routing atau dua Vercel project. Dokumentasikan keputusan itu.

## 4. Pemetaan route publik

| URL | Modul halaman | Keterangan |
|---|---|---|
| `/` | `pages/public/beranda/route.tsx` | Ringkasan perusahaan |
| `/layanan` | `pages/public/layanan/route.tsx` | Tiga pilar + fitur spesifik + portofolio |
| `/layanan/sales-marketing` | modul detail layanan | Halaman fokus Sales & Marketing (Direct Sales, Media Sosial, Paid Ads) |
| `/layanan/software-ai-automation` | modul detail layanan | Halaman fokus layanan |
| `/layanan/oem-white-label-tkdn` | modul detail layanan | Halaman fokus layanan |
| `/tentang` | `pages/public/tentang/route.tsx` | Profil, sejarah, legal publik |
| `/berita` | `pages/public/berita/daftar/route.tsx` | Daftar berita |
| `/berita/:slug` | `pages/public/berita/detail/route.tsx` | Detail berita |
| `/portofolio` | `pages/public/portofolio/route.tsx` | Opsional bila materi cukup |
| `/portofolio/:slug` | modul detail portofolio | Opsional |
| `/hubungi-kami` | `pages/public/hubungi-kami/route.tsx` | Form prospek |
| `/kebijakan-privasi` | modul kebijakan | Halaman legal |
| `/syarat-ketentuan` | modul kebijakan | Halaman legal |
| `/kebijakan-cookie` | modul kebijakan | Jika relevan |

Route admin dapat berbentuk `/` pada host `admin.pt-gmg.com` atau prefix `/admin` sesuai rancangan host routing. Jangan membuat asumsi sebelum menguji dukungan routing Vercel. Domain/host saja bukan keamanan.

## 5. Pembagian tanggung jawab

- `pages`: route-level composition, loader/action, metadata, view halaman.
- `components/ui`: primitive UI reusable dan aksesibel.
- `components/layout`: kerangka tampilan dan navigasi.
- `components/shared`: komponen lintas halaman yang bukan primitive UI.
- `services`: use case data dan domain bisnis; mutasi sensitif berjalan server-side.
- `lib`: integrasi provider, validasi, keamanan, SEO, utilitas rendah-level.
- `types`: tipe domain yang dipakai lintas modul.
- `config`: konfigurasi non-secret.

Komponen khusus satu halaman berada dekat halaman agar tidak mencemari direktori global.

## 6. Backend, strategi data sementara, dan target Cloudflare D1 + R2

Strategi data dirancang dalam **dua fase yang kompatibel**:

1. **Fase Sementara (JSON + TypeScript Adapter):**
   - Seluruh data konten awal (profil situs, deskripsi tiga layanan beserta fitur spesifiknya, kategori/tag, berita demo/dev, portofolio berizin, serta metadata dokumen legal) disimpan dalam berkas statis **`.json`** di `src/data/`.
   - Setiap berkas `.json` wajib didukung modul **`.ts`** (definisi tipe/interface ketat, validasi struktur, serta fungsi akses data asinkron di `src/services/`) sehingga halaman dan komponen tidak membaca `.json` mentah secara langsung.
   - Dengan pemisahan kontrak *repository* tersebut, perpindahan ke database hanya memerlukan penggantian implementasi di lapisan `services/` / `lib/cloudflare/` tanpa merombak komponen UI.
2. **Fase Target Produksi (Cloudflare D1 & Cloudflare R2):**
   - **Cloudflare D1** digunakan sebagai database SQL relasional (berbasis SQLite) dengan skema migrasi terversi di `db/migrations/` dan *parameterized queries*.
   - **Cloudflare R2** digunakan untuk object storage media publik (gambar berita, portofolio, aset situs) dan bucket privat (dokumen legal internal/lampiran terproteksi yang diakses lewat *signed URL* berumur pendek atau server proxy terotorisasi).
   - Karena D1/R2 berfokus pada data & storage, autentikasi admin, hashing password, dan verifikasi sesi dikelola penuh di server (cookie `HttpOnly`/`Secure`/`SameSite` atau penyedia auth server-side yang kompatibel).

Entitas data awal:

- `profil_situs` / `pengaturan_situs`
- `layanan`
- `portofolio`
- `kategori_berita`
- `tag_berita`
- `berita`
- `referensi_berita`
- `kontak_masuk`
- `dokumen_legal`
- `media`
- `pengguna_admin` / profil akun autentikasi
- `peran_admin` / kebijakan role
- `audit_log`

Terapkan migrasi SQL terversi untuk Cloudflare D1. Jangan menjadikan dashboard database sebagai satu-satunya catatan perubahan skema.

## 7. Domain dan deployment

- Domain publik target: `pt-gmg.com`.
- Pilih satu canonical host: apex atau `www`; redirect host alternatif dengan 301.
- Admin: `admin.pt-gmg.com`.
- Vercel: gunakan Local, Preview, Production environment terpisah.
- Gunakan preview deployment untuk QA.
- Domain dan DNS hanya dikonfigurasi oleh pemilik yang berwenang dan setelah pemeriksaan records.
- Jangan mengirim secret melalui chat atau menaruhnya di Git.
- Sediakan `.env.example` berisi nama variabel dan placeholder, bukan nilainya.

## 8. Contoh variabel lingkungan

Nama akhir harus disesuaikan dengan library/provider yang dipilih:

```env
NODE_ENV=development
SITE_URL=https://pt-gmg.com
ADMIN_SITE_URL=https://admin.pt-gmg.com

# Mode sumber data: json (sementara) | d1 (Cloudflare D1)
DATA_SOURCE_MODE=json

# Cloudflare D1 & R2 — jangan isi nilai produksi ke contoh ini
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_D1_DATABASE_ID=
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_R2_PUBLIC_BUCKET=
CLOUDFLARE_R2_PRIVATE_BUCKET=
CLOUDFLARE_R2_ACCESS_KEY_ID=
CLOUDFLARE_R2_SECRET_ACCESS_KEY=
CLOUDFLARE_R2_PUBLIC_BASE_URL=

# Session & autentikasi admin (server-only)
SESSION_SECRET=

# Email provider; semua pemrosesan wajib di server
EMAIL_PROVIDER_API_KEY=
CONTACT_FROM_EMAIL=
CONTACT_NOTIFY_EMAIL=

# Optional analytics — aktifkan hanya setelah tinjauan privasi/consent
ANALYTICS_PROVIDER=
ANALYTICS_ID=
```

Jangan expose `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `SESSION_SECRET`, atau email provider API key ke variabel yang dibundel sebagai public.

## 9. Kriteria arsitektur

- SSR bekerja pada public routes yang memerlukan SEO.
- Route modules terorganisir di `src/pages`.
- Tidak ada duplikasi layout public/admin yang tidak disengaja.
- Admin data-access diuji dengan akun/role yang berbeda.
- Database migrations dapat dijalankan ulang di environment baru.
- Build Vercel sukses di Preview sebelum Production.
