# Panduan Deployment & Env Cloudflare Worker (`web`)

Seluruh secret, koneksi database D1, ImageKit.io, dan Google Apps Script disimpan di **Cloudflare**. **Vercel hanya digunakan untuk hosting frontend** tanpa menyimpan secret apa pun.

## Ringkasan Konfigurasi Cloudflare Anda

- **Endpoint Worker**: `https://web.pt-gmg-id.workers.dev`
- **Nama Database D1**: `database-gmg`
- **Database ID**: `d8b2e011-e16e-4c31-a43f-0dfabb3c9598`
- **Nama Variabel Binding D1**: `D1` (Production & Previews)

---

## 1. Jalankan Schema & Seed SQL ke `database-gmg`

Masuk ke folder `public/code/cloudflare`:

```bash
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

*(Anda juga bisa menempelkan isi `schema.sql` dan `seed-*.sql` satu per satu melalui tab **Console** di Cloudflare D1 Dashboard.)*

---

## 2. Simpan Secret di Cloudflare Worker

Melalui Cloudflare Dashboard → Workers → **web** → **Settings → Variables and Secrets**, atau lewat CLI:

```bash
npx wrangler secret put SESSION-SECRET
npx wrangler secret put IMAGEKIT-PRIVATE-KEY
npx wrangler secret put GOOGLE-APPS-SCRIPT-URL
```

Pastikan variabel non-secret di `wrangler.toml` (`[vars]`) sudah terisi sesuai domain Vercel dan endpoint ImageKit Anda (`ALLOWED-ORIGINS`, `IMAGEKIT-PUBLIC-KEY`, `IMAGEKIT-URL-ENDPOINT`, `IMAGEKIT-UPLOAD-FOLDER`). Subfolder `/keuangan` dan `/catatan` akan dibuat otomatis di dalam `IMAGEKIT-UPLOAD-FOLDER`.

---

## 3. Deploy Worker

```bash
npx wrangler deploy
```

Setelah deploy, uji kesehatan endpoint di browser:
`https://web.pt-gmg-id.workers.dev/api/kesehatan`

Respons akan menampilkan `database_siap: true`, serta status `imagekit_siap` dan `gdrive_siap` tanpa membuka nilai secret apa pun.

---

## 4. Aktivasi Super Admin Pertama

Seed `pengguna.sql` memakai hash nonaktif agar tidak ada kata sandi bawaan. Setelah Worker aktif, panggil sekali:

`POST https://web.pt-gmg-id.workers.dev/api/auth/bootstrap`  
Body JSON berisi `email`, `nama_lengkap`, dan `kata_sandi` (min. 10 karakter).

Setelah akun `super_admin` pertama aktif, endpoint bootstrap otomatis terkunci permanen.
