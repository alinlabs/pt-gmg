# EXECUTE 9 — OPERASIONAL ADMIN, MEDIA, LEADS, DAN PENGATURAN

## Baca

`main.md`, `guide.md`, `admin-panel.md`, `security-and-privacy.md`, `testing-and-acceptance.md`, serta hasil Execute 8.

## Tujuan

Melengkapi admin agar tim GMG dapat mengelola konten dan prospek secara konsisten.

## Tugas

1. Dashboard dengan angka yang dihitung dari Cloudflare D1 real (atau dari kontrak repository terstruktur dengan status eksplisit bila masih mode data statis sementara), bukan angka acak/dummy.
2. Modul layanan terstruktur: edit copy dan metadata melalui field terbatas, bukan page builder bebas yang merusak brand.
3. Modul kontak masuk: list, search, filter, detail, status, catatan internal, archive, dan export berizin.
4. Modul media library terhubung ke **Cloudflare R2**: upload validation, batas ukuran/MIME, alt text, pemisahan bucket public/private, delete control, dan signed URL / server proxy untuk private file.
5. Modul dokumen legal: metadata di D1 (atau adapter), status verifikasi, flag public/private, file di bucket privat/publik R2 dengan preview/download sesuai role.
6. Modul pengaturan situs: identitas, footer, sosial, kontak, SEO default, dan preferensi yang tidak berisi secret.
7. Modul pengguna dan peran hanya untuk role yang diberi wewenang.
8. Audit log aksi sensitif; jangan menyimpan data berlebih.
9. Tambahkan pencarian/filter/pagination dan loading/empty/error state di semua modul yang relevan.
10. Tinjau responsive admin dan aksesibilitas keyboard melalui source code dan browser test non-visual (DOM snapshot/`eval`) tanpa mengambil screenshot atau gambar.

## Validasi

- User tanpa izin tidak dapat mengubah atau membaca data.
- Media private tidak public.
- Upload type/size diuji.
- Export hanya role yang berhak dan tercatat.
- Kontak tidak muncul di frontend publik.
- Pengaturan situs tidak dapat digunakan untuk menanam script berbahaya.

## Gerbang

Admin mencakup kebutuhan operasional minimum dan aman dipakai oleh role yang ditetapkan.
