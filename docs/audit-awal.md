# Audit Awal Repository — Website PT Galaksi Mitra Gemilang (GMG)

**Tanggal Audit:** 7 Desember 2026  
**Tahap:** Execute 1 (Audit & Baseline, tanpa perubahan kode aplikasi atau instalasi dependency)

---

## 1. Status Umum Repository

Repository berada pada kondisi **proyek awal (Tahap 0)** dengan *scaffold* **Vite 8 + React 19 + TypeScript 7 + Tailwind CSS v4** serta satu halaman fondasi statis pada `index.html` untuk PT Galaksi Mitra Gemilang (GMG). Belum terdapat *routing* multi-halaman, *server-side rendering* (SSR), sistem autentikasi, database, *test suite*, maupun pipeline CI/CD.

Catatan lingkungan: direktori kerja saat ini belum diinisialisasi sebagai repository Git (`git status` mengembalikan `not a git repository`).

---

## 2. Inventarisasi Direktori & Berkas Aktual

### Root Direktori (`/`)
| Path | Fungsi Aktual | Catatan |
|---|---|---|
| `index.html` | Halaman fondasi Tahap 0 (HTML semantik + CSS internal, tema charcoal & aksen gold) | Memuat `#root` (`hidden`) + `/src/main.tsx` demi menjaga kompatibilitas build Vite |
| `package.json` | Manifest proyek (`react-example`), skrip `dev`, `build`, `preview`, `clean`, `lint` | Menggunakan `"type": "module"` |
| `bun.lock` | Lockfile Bun tersedia di root | Runtime & package manager tersedia: `node v22.23.5`, `npm 10.9.9`, `bun 1.4.5` |
| `tsconfig.json` | Konfigurasi TypeScript (`ES2022`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`) | Belum mengaktifkan `"strict": true` maupun `"resolveJsonModule": true` |
| `vite.config.ts` | Konfigurasi Vite (`@vitejs/plugin-react`, `@tailwindcss/vite`, plugin copy `src/assets`) | Menggunakan `__dirname` yang memunculkan peringatan Vite 8 (`configLoader: 'native'`) |
| `metadata.json` | Metadata applet AI Studio untuk GMG | Sudah terisi nama & deskripsi GMG |
| `.env.example` | Contoh variabel lingkungan (`GEMINI_API_KEY`, `APP_URL`) | Tidak ada file `.env` aktif di root |
| `.gitignore` | Mengabaikan `node_modules/`, `build/`, `dist/`, `coverage/`, `.env*` (`!.env.example`) | Perlu dipastikan tetap mengecualikan `.playwright-cli/` & secret |
| `GMG-PLAN/` | 25 berkas spesifikasi & rencana eksekusi (`README.md`, `main.md`, `guide.md`, dll.) | Sudah diperbarui dengan kebijakan non-visual testing & target D1/R2 + JSON/TS |

### Direktori `src/`
| Path | Fungsi Aktual | Catatan |
|---|---|---|
| `src/main.tsx` | Entry client React (`createRoot`) yang merender `<App />` dan mengimpor `./index.css` | Masih template minimal |
| `src/App.tsx` | Komponen kosong (`export default function App() { return <div></div>; }`) | Belum ada layout, routing, atau halaman |
| `src/index.css` | Hanya berisi `@import "tailwindcss";` | Belum memiliki token desain light/dark GMG maupun `@custom-variant dark` |

---

## 3. Inventarisasi Dependensi & Script

### Dependencies (`package.json`)
- `react`: `^19.0.1`
- `react-dom`: `^19.0.1`
- `vite`: `^8.3.0` (terpasang `v8.4.1`)
- `@vitejs/plugin-react`: `^6.1.1`
- `@tailwindcss/vite`: `^4.3.3`
- `tailwindcss`: `^4.3.3` (juga tercantum di devDependencies)
- `express`: `^4.21.2`
- `dotenv`: `^17.2.3`
- `lucide-react`: `^0.546.0`
- `motion`: `^12.23.24`
- `@google/genai`: `^2.4.0` *(bawaan template environment, belum digunakan oleh website GMG)*

### DevDependencies (`package.json`)
- `typescript`: `^7.0.2`
- `tsx`: `^4.21.0`
- `@types/node`: `^22.14.0`
- `@types/react`: `^19.3.0`
- `@types/react-dom`: `^19.3.0`
- `@types/express`: `^4.17.21`
- `autoprefixer`: `^10.4.21`
- `esbuild`: `^0.25.0`

### Scripts (`package.json`)
- `dev`: `vite --port=3000 --host=0.0.0.0`
- `build`: `vite build`
- `preview`: `vite preview`
- `clean`: `rm -rf dist server.js`
- `lint`: `tsc --noEmit` *(catatan: saat ini `lint` hanya menjalankan typecheck `tsc`, belum ada ESLint/formatter/test script)*

---

## 4. Analisis Pola UI, Token, dan Technical Debt Awal

1. **UI & Design Tokens**:
   - Halaman awal `index.html` sudah menerapkan arah warna dasar charcoal (`#111214`, `#17191c`) dan aksen emas (`#c9a354`), serta copy awal yang patuh pada batas fakta `main.md`.
   - Namun implementasi masih berupa CSS inline satu halaman untuk *dark mode* saja; belum ada token *light/dark* terpusat di `src/`, belum ada *theme toggle*, dan belum ada komponen UI reusable (`Button`, `Input`, `Dialog`, `Header`, `Footer`, dll.).
2. **Routing, SSR, & SEO**:
   - Belum ada *router* maupun SSR. `vite build` menghasilkan SPA statis (`dist/index.html` + bundle client).
   - Belum ada `sitemap.xml`, `robots.txt`, metadata dinamis per halaman, maupun structured data.
3. **Data, Backend, Auth, & Storage**:
   - Belum ada lapisan data (`src/data/` atau `src/services/`), database (`Cloudflare D1`), object storage (`Cloudflare R2`), maupun autentikasi admin server-side.
4. **Technical Debt & Risiko yang Teridentifikasi**:
   - `tsconfig.json` belum mengaktifkan `"strict": true` dan `"resolveJsonModule": true`.
   - `vite.config.ts` memakai `__dirname` yang memunculkan peringatan kompatibilitas Vite 8 (`Use import.meta.dirname instead`).
   - `tailwindcss` tercantum ganda di `dependencies` dan `devDependencies`.
   - Nama paket di `package.json` masih `"react-example"`.
   - Belum ada skrip unit/integration/E2E test dan belum ada linter kode terpisah dari `tsc --noEmit`.
   - Repository belum berada di bawah version control Git.

---

## 5. Hasil Baseline Command (Tahap 1)

Seluruh perintah non-destruktif yang dijalankan pada Tahap 1:

| Pemeriksaan | Perintah | Hasil Aktual | Status |
|---|---|---|---|
| Versi runtime | `node -v && npm -v && bun -v` | `v22.23.5`, `10.9.9`, `1.4.5` | PASS |
| Status Git | `git status --short` | `fatal: not a git repository` | INFO (Belum ada repo Git) |
| Typecheck | `npm run lint` (`tsc --noEmit`) | Exit code `0`, tanpa error | PASS |
| Production Build | `npm run build` (`vite build`) | Exit code `0`, `dist/` terbentuk (`399ms`); terdapat 1 warning `__dirname` di `vite.config.ts:22` | PASS DENGAN CATATAN |

*Catatan: Tidak dilakukan pengambilan screenshot atau perubahan kode aplikasi pada tahap ini sesuai aturan Execute 1.*
