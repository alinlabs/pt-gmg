# SPESIFIKASI ADMIN PANEL GMG

## 1. Prinsip

Admin panel adalah area operasional internal. Tautannya tidak ditampilkan di UI publik dan direncanakan di `admin.pt-gmg.com`. Perlindungan harus dilakukan dengan autentikasi, otorisasi server/database, session security, dan kontrol jaringan/provider yang tersedia. URL yang tersembunyi bukan mekanisme keamanan.

## 2. Modul

### Dashboard

Ringkasan berita published/draft, portofolio published/draft, pesan kontak baru, status tindak lanjut, aktivitas terbaru, dan shortcut. Jangan menampilkan data yang user tidak berhak lihat.

### Berita

- Daftar, cari, filter, pagination.
- Buat/edit draft.
- Preview sebelum tayang.
- Review/approve bila role mendukung.
- Jadwalkan/publish/unpublish.
- Kelola kategori dan tag.
- Thumbnail dan editor konten.
- SEO title/description, canonical bila diperlukan, Open Graph image.
- Simpan daftar sumber referensi.
- Riwayat pembaruan/penulis bila layak.

### Portofolio

CRUD, relasi layanan, status publikasi, media, metadata, dan field izin publikasi/logo.

### Layanan

Edit deskripsi layanan/CTA dengan schema terstruktur. Batasi elemen desain bebas yang dapat merusak konsistensi website; prioritaskan field yang sudah ditetapkan.

### Kontak masuk

- Daftar pesan dengan filter status/tanggal/layanan.
- Detail prospek.
- Status: baru, diproses, dihubungi, selesai, spam/diarsipkan.
- Catatan internal terbatas.
- Ekspor hanya untuk role berwenang, dengan audit log.
- Jangan menampilkan data sensitif pada dashboard/notification preview.

### Media library

Upload, search, metadata, alt text, pengelompokan, penghapusan aman, dan validasi jenis/ukuran file. Jangan menganggap ekstensi file sebagai bukti MIME.

### Dokumen legal

Simpan metadata dokumen; tandai apakah boleh dipublikasi. File privat tidak boleh berada di bucket public atau dapat diakses dengan URL permanen.

### Pengaturan situs

Nama perusahaan, tagline, favicon/logo, kontak resmi, sosial, footer, canonical base URL, default SEO, dan konfigurasi yang memang aman dikelola admin. Jangan jadikan CMS sebagai tempat menyimpan secrets.

### Pengguna dan peran

Akun admin yang telah diundang. Role minimal dapat berupa:

- `super_admin`: pengaturan kritis dan manajemen akun.
- `admin`: pengelolaan konten serta operasional sesuai kewenangan.
- `editor`: berita/portofolio dan media tanpa pengaturan keamanan.
- `viewer` bila perlu: baca data tertentu tanpa mutasi.

Role akhir harus mengikuti kebutuhan aktual. Default deny; berikan hak minimum.

### Audit log

Catat tindakan penting: login sukses/gagal (tanpa password/token), perubahan role, publish/unpublish, penghapusan, export, perubahan pengaturan, dan tindakan sensitif. Batasi akses dan jangan menyimpan credential atau data pribadi berlebihan.

## 3. Status editorial

Gunakan workflow sederhana:

`draft -> in_review -> approved -> scheduled/published -> archived`

Role dan transisi status harus eksplisit. Jangan membolehkan editor biasa melewati review jika organisasi memilih workflow persetujuan.

## 4. Login dan sesi

- Tidak ada pendaftaran publik.
- Login melalui mekanisme Auth yang didukung provider.
- Verifikasi identitas pada server untuk setiap route/action sensitif.
- Validasi peran/izin dari klaim atau database yang tidak dapat diubah pengguna.
- Cookie sesi aman: HttpOnly, Secure pada HTTPS, SameSite sesuai kebutuhan, masa berlaku wajar.
- Rate limit login dan mutasi sensitif.
- Sediakan logout dan invalidasi sesi yang benar.
- MFA/2FA sangat dianjurkan untuk role administrator bila didukung provider.
- Jangan bergantung pada state React atau guard client-only.

## 5. Penyimpanan media

- Pisahkan bucket public untuk aset yang memang boleh dipublikasikan dari private untuk dokumen internal.
- Batasi file type dan ukuran.
- Gunakan random object key, bukan nama file mentah dari pengguna.
- Validasi MIME/signature bila sesuai, dan jangan menjalankan file upload.
- Hindari SVG upload dari publik tanpa sanitasi dan kebijakan ketat.
- Private object diakses melalui signed URL berumur pendek atau server proxy yang terotorisasi.
- Buat proses backup dan retensi.

## 6. Pengalaman antarmuka admin

- Tampilan desktop efisien dan mobile tetap usable.
- Sidebar konsisten, collapse pada viewport kecil.
- Tabel punya search/filter/pagination/loading/empty/error.
- Form punya label, validasi, dirty state, dan konfirmasi kehilangan perubahan.
- Aksi destructive butuh konfirmasi dan feedback.
- Status menggunakan teks yang jelas; jangan mengandalkan warna saja.
- Dark/light mengikuti design system.
- Jangan menampilkan badge berlebihan; status boleh memakai label teks semantik yang sederhana.

## 7. Kriteria lulus admin

- Pengunjung anonim tidak dapat membuka data admin.
- Login tidak menampilkan error yang membocorkan apakah email terdaftar bila tidak perlu.
- Editor tidak dapat mengubah pengaturan sistem/role.
- Akses data dan mutasi Cloudflare D1 serta bucket privat Cloudflare R2 diuji di server untuk setiap role.
- Media privat tidak dapat dibuka tanpa otorisasi.
- Semua operasi penting punya error/success feedback.
- Audit log untuk aksi yang sudah ditetapkan berjalan.
