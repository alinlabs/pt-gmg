# KEAMANAN, DATA PRIBADI, DAN PRIVASI

## 1. Prinsip keamanan

Gunakan prinsip least privilege, secure by default, defense in depth, validasi server-side, dan minimisasi data. Terapkan standar pengujian yang relevan seperti OWASP ASVS sebagai acuan, bukan klaim sertifikasi.

## 2. Autentikasi dan otorisasi

- Route admin dan setiap loader/action/server endpoint memvalidasi sesi.
- Otorisasi per tindakan dan sumber data; login bukan berarti boleh mengakses semua.
- Jangan mempercayai role dari localStorage, state frontend, atau user-editable metadata.
- Seluruh otorisasi akses data ke Cloudflare D1 maupun Cloudflare R2 wajib ditegakkan di server/API (default-deny dan validasi role per operasi).
- Uji izin yang boleh dan ditolak: anonymous, authenticated, editor, admin, super admin.
- API token Cloudflare D1, R2 secret key, dan session secret hanya berada di server/environment. Jangan pernah kirim ke browser.
- Tidak ada public admin signup.

## 3. Proteksi form kontak

- Validasi server-side untuk setiap field.
- Panjang maksimum dan karakter yang diterima sesuai kebutuhan.
- Normalisasi email/telepon tanpa mengubah data menjadi tidak valid.
- Proteksi spam dan rate limit. Honeypot atau challenge tambahan hanya bila dibutuhkan.
- Cegah CSRF sesuai desain auth dan origin policy framework.
- Encode output untuk mencegah XSS saat konten pesan ditampilkan.
- Jangan membuat link HTML otomatis dari isi pesan tanpa sanitasi.
- Simpan hanya data yang perlu untuk menindaklanjuti permintaan.
- Jangan tampilkan pesan ke pengguna lain atau ke halaman publik.

## 4. Upload

- Batasi ukuran, tipe, dan jumlah upload.
- Periksa content-type/magic bytes bila sesuai.
- Nama file storage dibuat server-side.
- Private storage secara default untuk dokumen internal.
- Periksa file SVG/HTML aktif; jangan menerima format berisiko tanpa sanitasi.
- Batasi hak delete/update berdasarkan role.
- Terapkan retensi dan backup.

## 5. Data, lapisan JSON+TS sementara, dan Cloudflare D1

- Gunakan migration SQL terkontrol (`db/migrations/`) untuk skema Cloudflare D1.
- Terapkan foreign key, unique constraints, check constraints, dan indexes sesuai data model SQLite/D1.
- Gunakan *parameterized queries* / prepared statements untuk seluruh query D1; dilarang menyusun SQL dengan string concatenation dari input pengguna.
- Tidak ada kredensial mentah di berkas `.json` sementara maupun di tabel konten biasa.
- Hindari data personal berlebih di log.
- Uji kontrol akses dan validasi input untuk operasi SELECT/INSERT/UPDATE/DELETE pada role relevan di lapisan server/service.
- Gunakan batch/transaksi D1 secara konsisten untuk proses multi-langkah.

## 6. HTTP dan browser security

Tinjau header yang sesuai dengan stack/hosting:

- Content-Security-Policy yang realistis dan diuji.
- Strict-Transport-Security setelah domain HTTPS siap.
- X-Content-Type-Options: nosniff.
- Referrer-Policy.
- Permissions-Policy yang membatasi kapabilitas yang tidak digunakan.
- Frame protection melalui CSP `frame-ancestors` atau kontrol kompatibel.
- Cache-Control yang tepat khususnya pada respons terautentikasi. Jangan sampai cache CDN menyajikan respons admin ke pengguna lain.

Jangan menambahkan CSP ketat secara membabi buta sampai merusak asset yang sah; mulai dari report/test, lalu enforce.

## 7. Privasi formulir

Kebijakan Privasi perlu menjelaskan setidaknya:

- identitas pengelola data dan kanal kontak resmi;
- jenis data yang diambil melalui formulir;
- tujuan pemrosesan;
- dasar/persetujuan sesuai konteks dan hukum yang berlaku;
- pihak/provider pemroses yang relevan;
- retensi dan penghapusan;
- keamanan dan batasan;
- hak subjek data dan cara mengajukan permintaan;
- transfer/lokasi pemrosesan lintas negara bila relevan.

Konten legal harus ditinjau pihak perusahaan/penasihat yang berwenang sebelum tayang. Template AI bukan nasihat hukum dan tidak otomatis sesuai semua keadaan.

## 8. Cookies dan analytics

- Cookie esensial untuk keamanan/sesi harus dibedakan dari analytics/advertising.
- Jangan menambahkan tracking non-esensial sebelum mekanisme pemberitahuan/consent ditentukan.
- Bila tidak memakai cookie non-esensial, jangan menambahkan consent banner hanya sebagai ornamen.
- Kebijakan cookie hanya dibuat jika relevan dengan teknologi aktual.
- Jangan memuat analytics pihak ketiga sebelum pilihan privasi dan kebutuhan diulas.

## 9. Kejadian keamanan dan operasional

- Jangan menaruh secret di Git.
- Sediakan `.env.example` tanpa nilai rahasia.
- Rotasi secret jika pernah terekspos.
- Dokumentasikan siapa yang punya akses produksi.
- Audit log dibatasi dan disimpan secukupnya.
- Siapkan backup dan langkah pemulihan database/media.
- Jangan menampilkan stack trace, SQL, token, atau detail provider kepada pengunjung.
