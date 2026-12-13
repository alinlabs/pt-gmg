# Panduan Setup Lokal — Website PT Galaksi Mitra Gemilang (GMG)

## 1. Prasyarat
- Node.js `v22+` (teruji pada `v22.23.5`)
- `npm` (atau `bun` bila digunakan untuk instalasi lockfile)

## 2. Konfigurasi Lingkungan
1. Salin `.env.example` menjadi `.env` (jangan pernah commit `.env` ke Git).
2. Pada tahap awal (`DATA_SOURCE_MODE=json`), tidak dibutuhkan kredensial Cloudflare D1 atau R2 untuk menjalankan aplikasi secara lokal.

## 3. Perintah Utama

| Perintah | Kegunaan |
|---|---|
| `npm install` | Memasang seluruh dependency proyek |
| `npm run dev` | Menjalankan server Express + Vite SSR dev pada `http://localhost:3000` |
| `npm run typecheck` | Menjalankan `react-router typegen && tsc --noEmit` |
| `npm run lint` | Menjalankan validasi typecheck proyek |
| `npm test` | Menjalankan unit test (`tsx --test tests/unit/*.test.ts`) |
| `npm run build` | Membangun bundle client dan server SSR ke direktori `build/` |
| `npm start` | Menjalankan build produksi (`NODE_ENV=production node server.ts`) pada port `3000` |

## 4. Lapisan Data Sementara (`JSON + TypeScript`)
- Berkas data statis berada di `src/data/*.json`.
- Validasi skema (Zod) berada di `src/data/loader.ts` dan kontrak repository asinkron berada di `src/services/repository.ts`.
- Komponen UI dan *route* hanya memanggil `getRepository()`, sehingga migrasi ke Cloudflare D1 & R2 pada tahap berikutnya hanya mengganti adapter di `src/services/` dan `src/lib/cloudflare/`.

## 5. Halaman Verifikasi Internal
- Route `/_dev/design-system` disediakan khusus untuk menguji token warna light/dark, tipografi, komponen UI, form controls, dialog, dan feedback states.
- Route tersebut berlabel `noindex, nofollow` dan tidak ditautkan pada navigasi publik.
