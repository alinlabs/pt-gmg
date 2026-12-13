# SUMBER REFERENSI TEKNIS & REPOSITORI

**Aturan:** periksa dokumentasi resmi dan kondisi repo saat eksekusi. Versi, API, package names, lisensi, dan praktik keamanan dapat berubah. Jangan memasang package hanya dari artikel pihak ketiga.

## 1. Gemini 4 Hydrogen

- Pengumuman Google: https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/
- Model card Google DeepMind: https://deepmind.google/models/model-cards/gemini-4-hydrogen/
- Gemini developer updates: https://blog.google/innovation-and-ai/technology/developers-tools/build-with-gemini-4-hydrogen/

Gunakan informasi tersebut untuk memahami karakter model dan batasannya. Jangan menafsirkan klaim vendor sebagai jaminan keberhasilan proyek. Tetap lakukan tes, code review, dan verifikasi sumber.

## 2. Framework, routing, SSR

- React Router Framework installation: https://reactrouter.com/start/framework/installation
- React Router routing config: https://reactrouter.com/start/framework/routing
- React Router config (`appDirectory`, SSR, prerender): https://reactrouter.com/api/framework-conventions/react-router.config.ts
- React Router route modules (`loader`, `action`, metadata): https://reactrouter.com/start/framework/route-module
- React Router meta/SEO: https://reactrouter.com/how-to/meta
- Vercel React Router: https://vercel.com/docs/frameworks/frontend/react-router
- GitHub React Router: https://github.com/remix-run/react-router

Alasan referensi: framework mode mendukung SSR, route module, loader/action, dan konfigurasi direktori aplikasi. Cocok untuk menyelaraskan route modules dengan `src/pages/...` tanpa harus mengadopsi folder default yang berbeda.

## 3. Styling, komponen, ikon, motion

- Tailwind CSS docs: https://tailwindcss.com/docs
- Tailwind CSS GitHub: https://github.com/tailwindlabs/tailwindcss
- shadcn/ui docs: https://ui.shadcn.com/docs
- shadcn/ui GitHub: https://github.com/shadcn-ui/ui
- Radix UI docs: https://www.radix-ui.com/primitives/docs/overview/introduction
- Radix UI GitHub: https://github.com/radix-ui/primitives
- Lucide icons: https://lucide.dev/guide/packages/lucide-react
- Lucide GitHub: https://github.com/lucide-icons/lucide
- Motion docs: https://motion.dev/docs
- Motion GitHub: https://github.com/motiondivision/motion
- Inter font: https://rsms.me/inter/
- Inter GitHub: https://github.com/rsms/inter

Pakai shadcn/ui/Radix sebagai starting point bila sesuai, bukan untuk menjejalkan komponen yang tidak diperlukan. Tinjau lisensi dan dependency tree.

## 4. Backend, database (Cloudflare D1), storage (Cloudflare R2), dan auth

- Cloudflare D1 docs: https://developers.cloudflare.com/d1/
- Cloudflare D1 migrations & Wrangler: https://developers.cloudflare.com/d1/reference/migrations/
- Cloudflare R2 docs: https://developers.cloudflare.com/r2/
- Cloudflare R2 presigned URLs & S3 compatibility: https://developers.cloudflare.com/r2/api/s3/presigned-urls/
- Cloudflare Workers / Pages bindings: https://developers.cloudflare.com/workers/runtime-apis/bindings/
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

Catatan: pada fase awal sebelum integrasi aktif, data konten disajikan dari JSON statis (`src/data/*.json`) yang divalidasi dan diakses melalui interface TypeScript (`*.ts`) sehingga siap dihubungkan ke adapter Cloudflare D1 dan Cloudflare R2 tanpa mengubah UI. Saat menggunakan D1, seluruh query wajib terparameterisasi; saat menggunakan R2, pisahkan bucket publik dari bucket privat.

## 5. Hosting/deployment

- Vercel React Router: https://vercel.com/docs/frameworks/frontend/react-router
- Vercel custom domain: https://vercel.com/docs/domains/set-up-custom-domain
- Vercel environments: https://vercel.com/docs/deployments/environments
- Vercel environment variables: https://vercel.com/docs/environment-variables
- Vercel GitHub: https://github.com/vercel/vercel

Gunakan preview deployments sebelum production. Domain/DNS harus diubah oleh pemilik domain/administrator berwenang.

## 6. SEO dan aksesibilitas

- Google Search Essentials: https://developers.google.com/search/docs/essentials
- Google SEO Starter Guide: https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- Google JavaScript SEO basics: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- Google structured data intro: https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data
- Sitemap guidance: https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview
- web.dev Learn Accessibility: https://web.dev/learn/accessibility/
- W3C WAI: https://www.w3.org/WAI/standards-guidelines/wcag/

## 7. Keamanan

- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- OWASP ASVS GitHub (source of truth): https://github.com/OWASP/ASVS
- OWASP Cheat Sheet Series: https://cheatsheetseries.owasp.org/
- OWASP Authentication Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- OWASP Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html

## 8. Cara menggunakan repo GitHub sebagai referensi

Sebelum mengadopsi potongan kode atau komponen:

1. Buka README, docs, package manifest, dan versi rilis.
2. Periksa commit terakhir, issue terbuka, status maintenance, dan security advisories.
3. Baca LICENSE dan lisensi asset/font.
4. Periksa accessibility, SSR behavior, bundle size, dan kompatibilitas versi.
5. Ekstrak pola yang diperlukan; jangan copy keseluruhan proyek tanpa alasan.
6. Catat dependency baru, manfaat, risiko, dan alternatif.

## 9. Prinsip memilih sumber

Dokumentasi resmi > repo resmi pemilik library > spesifikasi/standar resmi > artikel ahli dengan tanggal dan referensi jelas > forum diskusi. Forum boleh membantu menemukan bug/solusi, tetapi verifikasi ke docs/source code sebelum mengadopsi.
