# Keputusan Arsitektur Host Admin (`admin.pt-gmg.com`) & Integrasi Cloudflare D1/R2

**Tahap:** Execute 8 (`GMG-PLAN/execute8.md`)  
**Pembaruan Terakhir:** 7 Desember 2026

---

## 1. Keputusan Host / Subdomain Admin vs Single Project Host-Aware

### Pilihan Ditetapkan: **Single Codebase + Host-Aware Middleware & Route Guard**
Seluruh aplikasi publik (`pt-gmg.com`) dan panel admin (`admin.pt-gmg.com`) berada dalam satu repository terpadu dengan pemisahan batas eksekusi dan proteksi per host:

1. **Produksi dengan DNS Subdomain (`admin.pt-gmg.com`)**:
   - Variabel `ADMIN_SITE_URL=https://admin.pt-gmg.com` dan opsional `REQUIRE_ADMIN_HOST_IN_PROD=true`.
   - Middleware server pada `server.ts` memetakan host `admin.pt-gmg.com` langsung ke ruang rute `/admin` (mis. `GET /` pada `admin.pt-gmg.com` diarahkan internal ke `/admin`, `/login` -> `/admin/login`), serta memblokir akses `/admin/*` jika diminta melalui host publik `pt-gmg.com` ketika `REQUIRE_ADMIN_HOST_IN_PROD=true`.
2. **Preview & Pengembangan Lokal (Satu Host)**:
   - Pada lingkungan Preview tanpa wildcard/subdomain DNS maupun `localhost:3000`, panel admin tetap dapat diuji di prefix `/admin` dan `/admin/login`.
   - Seluruh respons `/admin/*` dan `/api/admin/*` otomatis menyertakan header `X-Robots-Tag: noindex, nofollow` serta `Cache-Control: no-store, private`.

### Trade-Off yang Ditimbang
| Opsi | Kelebihan | Risiko / Konsekuensi |
|---|---|---|
| **Single Project Host-Aware (Dipilih)** | Skema Zod, tipe domain, repository D1/R2, dan desain sistem selalu sinkron dalam satu deploy atomik; preview single-host langsung menguji alur penuh. | Harus memastikan middleware server & `sitemap.xml` memisahkan rute admin serta memblokir akses tidak sah secara ketat pada semua endpoint. |
| **Dua Project Vercel/Workers Terpisah** | Isolasi bundle dan blast-radius deployment lebih terpisah. | Duplikasi/paketisasi ulang tipe domain, migrasi SQL, dan menyulitkan verifikasi end-to-end pada satu URL Preview AI Studio. |

---

## 2. Model Keamanan Auth, Sesi, dan RBAC

- **Tanpa Public Sign-Up & Tanpa Default Password:** Tidak ada halaman pendaftaran umum dan tidak ada kata sandi bawaan di source code. Ketika database/store `pengguna_admin` belum memiliki akun `super_admin`, rute `/admin/login` menampilkan formulir satu kali **Bootstrap Super Admin Pertama** (`scrypt` + random 16-byte salt per pengguna) yang otomatis terkunci permanen setelah akun pertama dibuat.
- **Sesi Server & Cookie:** Token sesi mentah acak 32-byte disimpan hash SHA-256-nya di `sesi_admin` serta dikirim sebagai cookie `HttpOnly` yang ditandatangani HMAC (`gmg_admin_session`). Pada HTTPS (termasuk iframe Preview HTTPS), cookie memakai `Secure; SameSite=None; Partitioned`; pada HTTP lokal memakai `SameSite=Lax`.
- **RBAC Default-Deny (Server-Enforced):**
  - `anonymous`: ditolak (`401` pada API / redirect ke `/admin/login`).
  - `authenticated` tanpa role sah / akun nonaktif: ditolak (`403`).
  - `viewer`: baca ringkasan dashboard dasar tanpa mutasi.
  - `editor`: CRUD draf berita & portofolio, ajukan review (`in_review`), unggah media ke bucket **publik** R2. Tidak boleh approve/publish, tidak boleh membuka dokumen **privat** R2, dan tidak boleh mengubah pengguna/pengaturan.
  - `admin`: persetujuan & penerbitan editorial, portofolio + `izinPublikasi`, akses dokumen privat R2, baca audit log.
  - `super_admin`: seluruh hak `admin` + manajemen akun/role admin serta pengaturan sistem.

---

## 3. Cloudflare D1 & R2

- **Migrasi SQL Terversi:** `db/migrations/0001_initial_schema.sql` dan `db/migrations/0002_cms_dan_prospek.sql`.
- **Parameterized Queries:** `src/lib/cloudflare/d1.ts` memeriksa kesesuaian jumlah placeholder `?` dengan array parameter sebelum eksekusi melalui binding Workers atau Cloudflare D1 HTTP API.
- **Cloudflare R2:** `src/lib/cloudflare/r2.ts` memisahkan `CLOUDFLARE_R2_PUBLIC_BUCKET` dan `CLOUDFLARE_R2_PRIVATE_BUCKET`, memvalidasi magic-bytes berkas (JPEG/PNG/WebP/PDF; menolak SVG/HTML aktif), menghasilkan `object_key` acak berbasis UUID, serta memproteksi unduhan bucket privat melalui endpoint `/api/admin/media/:id` atau presigned GET URL S3 SigV4 berumur pendek.
