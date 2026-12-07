# Draf Konten Perusahaan & Tinjauan Legal — GMG

Dokumen internal ini menampung materi yang **belum disahkan secara tertulis oleh manajemen/penasihat hukum** agar tidak disajikan di tampilan publik sebagai fakta atau nasihat hukum final (`GMG-PLAN/execute5.md`).

---

## 1. Draf Visi, Misi, & Nilai Perusahaan (DRAF UNTUK PERSETUJUAN INTERNAL)

> **Status:** `Draf untuk persetujuan internal` — **Tidak ditampilkan pada halaman publik `/tentang` sebelum disetujui resmi oleh manajemen PT Galaksi Mitra Gemilang.**

### Usulan Draf Visi
Menjadi mitra pengadaan dan solusi bisnis yang tepercaya di Indonesia dalam menghubungkan kebutuhan operasional perusahaan dengan tenaga komersial, teknologi digital, dan pengembangan produk berstandar industri.

### Usulan Draf Misi
1. Menyediakan layanan Sales & Marketing yang adaptif melalui tenaga penjualan terlatih dan pengelolaan pemasaran digital yang terukur.
2. Mengembangkan website, aplikasi web, dan otomasi teknologi yang selaras dengan alur kerja operasional klien.
3. Memfasilitasi kerja sama OEM, White Label, dan pendampingan administrasi TKDN secara transparan antara pemilik merek dan mitra manufaktur.

### Usulan Draf Nilai Kerja
- **Kejelasan Ruang Lingkup:** Menetapkan ekspektasi yang realistis dan dapat dipertanggungjawabkan sejak awal kerja sama.
- **Kredibilitas Faktual:** Berkomunikasi berbasis data terverifikasi tanpa klaim berlebihan.
- **Kolaborasi Lintas Industri:** Menjaga keterhubungan yang sehat antara klien, penyedia teknologi, dan produsen.

---

## 2. Status Tinjauan Halaman Legal & Kebijakan

| Halaman | Route | Status Saat Ini | Catatan Wajib |
|---|---|---|---|
| **Kebijakan Privasi** | `/kebijakan-privasi` | **MEMERLUKAN REVIEW PERUSAHAAN / PENASIHAT HUKUM SEBELUM DISAHKAN** (`noindex, nofollow`) | Disusun mengikuti kerangka `security-and-privacy.md` §7. Kontak privasi otomatis disembunyikan hingga email/alamat resmi diisi pada pengaturan situs. **Jangan menyatakan "telah sesuai hukum" sebelum ditinjau penasihat berwenang.** |
| **Syarat & Ketentuan** | `/syarat-ketentuan` | **MEMERLUKAN REVIEW PERUSAHAAN / PENASIHAT HUKUM SEBELUM DISAHKAN** (`noindex, nofollow`) | Menjelaskan sifat informasional situs dan batasan peran fasilitator OEM/TKDN. |
| **Kebijakan Cookie** | `/kebijakan-cookie` *(belum dibuat)* | **TIDAK RELEVAN SAAT INI** | Situs publik tidak menggunakan cookie pelacakan/analitik maupun periklanan (hanya `localStorage` tema `gmg-theme`). Halaman `/kebijakan-cookie` serta consent banner hanya dibuat bila tracking/cookie non-esensial benar-benar diaktifkan (`execute5.md` #4 & `security-and-privacy.md` §8). |

---

## 3. Tata Kelola Dokumen Legalitas Publik (`dokumen-legal.json` → D1 + R2)

- **Aturan Ketat (`execute5.md` #3 & `main.md` §7):**
  - Field `sensitif` **wajib `false`**, `izinPublikasi` **wajib `true`**, dan `status` **wajib `'published'`** agar entri tampil di `/tentang#legalitas`.
  - Dokumen internal seperti akta lengkap, NIB/NPWP mentah tanpa izin publikasi, alamat pribadi, KTP/identitas pengurus, maupun tanda tangan dilarang keras dimasukkan sebagai aset publik dan harus tetap di bucket **privat** Cloudflare R2 bila diunggah pada tahap Admin/D1.
  - Seluruh URL preview/unduh disaring oleh `sanitizeDocumentUrl` agar hanya mengizinkan path relatif aman atau skema `https:`.
