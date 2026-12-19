-- ============================================================================
-- SKEMA UTAMA DATABASE SQL (Cloudflare D1 / SQLite)
-- PT Galaksi Mitra Gemilang (GMG) — Portal Admin Internal
-- Seluruh nama tabel dan kolom menggunakan Bahasa Indonesia (snake_case).
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ----------------------------------------------------------------------------
-- 1. PENGGUNA ADMIN & LOGIN
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pengguna (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  nama_lengkap TEXT NOT NULL,
  kata_sandi_hash TEXT NOT NULL,
  peran TEXT NOT NULL CHECK (peran IN ('viewer', 'editor', 'admin', 'super_admin')),
  aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS indeks_pengguna_peran_aktif
  ON pengguna (peran, aktif);

-- ----------------------------------------------------------------------------
-- 2. SESI LOGIN PENGGUNA
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sesi_pengguna (
  id TEXT PRIMARY KEY,
  id_pengguna TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  kedaluwarsa_pada TEXT NOT NULL,
  dicabut_pada TEXT,
  petunjuk_ip TEXT,
  dibuat_pada TEXT NOT NULL,
  FOREIGN KEY (id_pengguna) REFERENCES pengguna(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS indeks_sesi_pengguna_aktif
  ON sesi_pengguna (id_pengguna, kedaluwarsa_pada);

-- ----------------------------------------------------------------------------
-- 3. LOG AUDIT AKTIVITAS ADMIN
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS log_audit (
  id TEXT PRIMARY KEY,
  id_pelaku TEXT,
  email_pelaku TEXT,
  peran_pelaku TEXT,
  aksi TEXT NOT NULL,
  jenis_sumber_daya TEXT NOT NULL,
  id_sumber_daya TEXT,
  detail_json TEXT NOT NULL DEFAULT '{}',
  dibuat_pada TEXT NOT NULL,
  FOREIGN KEY (id_pelaku) REFERENCES pengguna(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS indeks_log_audit_waktu
  ON log_audit (dibuat_pada DESC);
CREATE INDEX IF NOT EXISTS indeks_log_audit_sumber
  ON log_audit (jenis_sumber_daya, id_sumber_daya);

-- ----------------------------------------------------------------------------
-- 4. PENCAPAIAN (MILESTONE) & RIWAYAT PROGRES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pencapaian (
  id TEXT PRIMARY KEY,
  fase TEXT NOT NULL CHECK (
    fase IN (
      'Legalitas & Pajak',
      'Operasional & Infrastruktur',
      'Komersial & 90 Hari',
      'Target Internal'
    )
  ),
  judul TEXT NOT NULL,
  deskripsi TEXT NOT NULL DEFAULT '',
  penanggung_jawab TEXT NOT NULL,
  target_waktu TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'belum' CHECK (status IN ('belum', 'proses', 'tercapai')),
  progres_persen INTEGER NOT NULL DEFAULT 0 CHECK (progres_persen BETWEEN 0 AND 100),
  bukti_pencapaian TEXT NOT NULL DEFAULT '',
  kustom INTEGER NOT NULL DEFAULT 0 CHECK (kustom IN (0, 1)),
  pernah_diperbarui INTEGER NOT NULL DEFAULT 0 CHECK (pernah_diperbarui IN (0, 1)),
  diperbarui_oleh_nama TEXT,
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS indeks_pencapaian_status_fase
  ON pencapaian (status, fase, target_waktu);

CREATE TABLE IF NOT EXISTS riwayat_pencapaian (
  id TEXT PRIMARY KEY,
  id_pencapaian TEXT NOT NULL,
  progres_persen INTEGER NOT NULL CHECK (progres_persen BETWEEN 0 AND 100),
  progres_sebelumnya INTEGER CHECK (progres_sebelumnya IS NULL OR (progres_sebelumnya BETWEEN 0 AND 100)),
  status TEXT NOT NULL CHECK (status IN ('belum', 'proses', 'tercapai')),
  status_sebelumnya TEXT CHECK (status_sebelumnya IS NULL OR status_sebelumnya IN ('belum', 'proses', 'tercapai')),
  catatan_pencapaian TEXT NOT NULL DEFAULT '',
  oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  FOREIGN KEY (id_pencapaian) REFERENCES pencapaian(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS indeks_riwayat_pencapaian_induk
  ON riwayat_pencapaian (id_pencapaian, dibuat_pada DESC);

-- ----------------------------------------------------------------------------
-- 5. KEUANGAN UMUM (RENCANA, PENGELUARAN, PEMASUKAN) + BUKTI IMAGEKIT.IO
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS keuangan (
  id TEXT PRIMARY KEY,
  tanggal TEXT NOT NULL,
  jenis TEXT NOT NULL CHECK (jenis IN ('rencana', 'pemasukan', 'pengeluaran')),
  kategori_pos TEXT NOT NULL CHECK (
    kategori_pos IN (
      'Proyek / PO Klien',
      'Sewa / Maintenance',
      'Biaya Legal & Pajak',
      'Biaya Kantor & Digital',
      'Biaya Pemasaran & Transport',
      'Gaji / Fee Tim Inti',
      'HPP / Subkontraktor'
    )
  ),
  divisi TEXT NOT NULL DEFAULT 'korporat' CHECK (divisi IN ('korporat', 'gmg_technology', 'ruangkarya')),
  deskripsi TEXT NOT NULL,
  nominal_rp INTEGER NOT NULL CHECK (nominal_rp > 0),
  referensi_dokumen TEXT NOT NULL DEFAULT '',
  id_rencana TEXT,
  url_bukti_imagekit TEXT,
  nama_berkas_bukti TEXT,
  id_berkas_imagekit TEXT,
  dicatat_oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL,
  FOREIGN KEY (id_rencana) REFERENCES keuangan(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS indeks_keuangan_jenis_tanggal
  ON keuangan (jenis, tanggal DESC);
CREATE INDEX IF NOT EXISTS indeks_keuangan_rencana
  ON keuangan (id_rencana);

-- ----------------------------------------------------------------------------
-- 6. RENCANA ANGGARAN 3 BULAN
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rencana_anggaran (
  id TEXT PRIMARY KEY,
  pos_anggaran TEXT NOT NULL,
  tipe TEXT NOT NULL CHECK (tipe IN ('biaya', 'target_omzet')),
  keterangan TEXT NOT NULL DEFAULT '',
  anggaran_rp INTEGER NOT NULL DEFAULT 0 CHECK (anggaran_rp >= 0),
  bulan_1_rp INTEGER NOT NULL DEFAULT 0 CHECK (bulan_1_rp >= 0),
  bulan_2_rp INTEGER NOT NULL DEFAULT 0 CHECK (bulan_2_rp >= 0),
  bulan_3_rp INTEGER NOT NULL DEFAULT 0 CHECK (bulan_3_rp >= 0),
  kustom INTEGER NOT NULL DEFAULT 0 CHECK (kustom IN (0, 1)),
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS indeks_rencana_anggaran_tipe
  ON rencana_anggaran (tipe);

-- ----------------------------------------------------------------------------
-- 7. CATATAN UMUM TIM & LAMPIRAN GAMBAR (SIAP IMAGEKIT.IO REALTIME)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catatan (
  id TEXT PRIMARY KEY,
  judul TEXT NOT NULL,
  kategori TEXT NOT NULL CHECK (
    kategori IN (
      'Rapat & Koordinasi',
      'Keputusan Manajemen',
      'Operasional Lapangan',
      'Tindak Lanjut Klien',
      'Umum'
    )
  ),
  isi TEXT NOT NULL,
  disematkan INTEGER NOT NULL DEFAULT 0 CHECK (disematkan IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'terbuka' CHECK (status IN ('terbuka', 'selesai', 'arsip')),
  id_penulis TEXT,
  nama_penulis TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL,
  FOREIGN KEY (id_penulis) REFERENCES pengguna(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS indeks_catatan_status_waktu
  ON catatan (disematkan DESC, diperbarui_pada DESC);

CREATE TABLE IF NOT EXISTS lampiran_gambar_catatan (
  id TEXT PRIMARY KEY,
  id_catatan TEXT NOT NULL,
  nama_berkas TEXT NOT NULL,
  tipe_mime TEXT NOT NULL,
  ukuran_byte INTEGER NOT NULL CHECK (ukuran_byte >= 0),
  url_imagekit TEXT,
  id_berkas_imagekit TEXT,
  id_media_lokal TEXT,
  diunggah_pada TEXT NOT NULL,
  FOREIGN KEY (id_catatan) REFERENCES catatan(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS indeks_lampiran_gambar_catatan_induk
  ON lampiran_gambar_catatan (id_catatan, diunggah_pada ASC);

-- ----------------------------------------------------------------------------
-- 8. DOKUMEN G-DRIVE (FILE, GOOGLE DOCS & GOOGLE SHEETS CRUD)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dokumen_gdrive (
  id TEXT PRIMARY KEY,
  judul TEXT NOT NULL,
  kategori_rak TEXT NOT NULL CHECK (
    kategori_rak IN (
      'Legalitas & Akta',
      'Pajak & PKP',
      'Keuangan & Bank',
      'Kontrak, PO & Invoice',
      'Operasional & SOP',
      'Umum'
    )
  ),
  nomor_dokumen TEXT NOT NULL DEFAULT '-',
  tanggal_dokumen TEXT NOT NULL,
  divisi TEXT NOT NULL DEFAULT 'korporat' CHECK (divisi IN ('korporat', 'gmg_technology', 'ruangkarya')),
  ringkasan TEXT NOT NULL DEFAULT '',
  tipe_dokumen TEXT NOT NULL DEFAULT 'file' CHECK (tipe_dokumen IN ('file', 'docs', 'sheets')),
  nama_berkas TEXT,
  ukuran_byte INTEGER,
  tipe_mime TEXT,
  url_berkas TEXT,
  id_berkas_google TEXT,
  url_sematan_google TEXT,
  konten_docs TEXT,
  konten_sheet_json TEXT,
  sumber TEXT NOT NULL DEFAULT 'google_apps_script' CHECK (sumber IN ('lokal', 'google_apps_script')),
  status_arsip TEXT NOT NULL DEFAULT 'aktif' CHECK (status_arsip IN ('aktif', 'verifikasi', 'arsip')),
  diarsipkan_oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS indeks_dokumen_gdrive_rak_tipe
  ON dokumen_gdrive (kategori_rak, tipe_dokumen, diperbarui_pada DESC);
CREATE INDEX IF NOT EXISTS indeks_dokumen_gdrive_id_google
  ON dokumen_gdrive (id_berkas_google);

-- ----------------------------------------------------------------------------
-- 9. DAFTAR PERIKSA LEGALITAS, PAJAK & PERBANKAN PT
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS daftar_periksa_legalitas (
  id TEXT PRIMARY KEY,
  komponen TEXT NOT NULL,
  target_tindakan TEXT NOT NULL,
  penanggung_jawab TEXT NOT NULL,
  tenggat_waktu TEXT NOT NULL,
  kondisi_awal TEXT NOT NULL,
  kondisi_saat_ini TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'belum' CHECK (status IN ('belum', 'proses', 'selesai')),
  catatan TEXT NOT NULL DEFAULT '',
  diperbarui_oleh_email TEXT,
  diperbarui_pada TEXT NOT NULL
);

-- ----------------------------------------------------------------------------
-- 10. DATABASE KLIEN (LOKASI, KONTAK, RIWAYAT & DOKUMEN TERKIRIM)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS klien (
  id TEXT PRIMARY KEY,
  nama_lokasi TEXT NOT NULL,
  kategori TEXT NOT NULL CHECK (
    kategori IN (
      'lead',
      'prospek',
      'qualified',
      'klien',
      'dormant',
      'calon_pelanggan',
      'pelanggan',
      'mitra_strategis'
    )
  ),
  industri TEXT NOT NULL,
  kota_provinsi TEXT NOT NULL,
  alamat_singkat TEXT NOT NULL DEFAULT '',
  provinsi_id TEXT,
  provinsi TEXT,
  kota_kab_id TEXT,
  kota_kab TEXT,
  kecamatan_id TEXT,
  kecamatan TEXT,
  desa_kelurahan_id TEXT,
  desa_kelurahan TEXT,
  detail_jalan TEXT,
  rt TEXT,
  rw TEXT,
  kode_pos TEXT,
  kontak_pic_ringkas TEXT NOT NULL DEFAULT '',
  situs_web TEXT,
  telepon_perusahaan TEXT,
  whatsapp_perusahaan TEXT,
  email_perusahaan TEXT,
  nama_pic TEXT,
  jabatan_pic TEXT,
  whatsapp_pic TEXT,
  email_pic TEXT,
  divisi_minat TEXT NOT NULL DEFAULT 'gmg_technology' CHECK (divisi_minat IN ('gmg_technology', 'ruangkarya')),
  status_pipeline TEXT NOT NULL DEFAULT 'prospek_baru' CHECK (
    status_pipeline IN (
      'prospek_baru',
      'presentasi_penawaran',
      'negosiasi',
      'aktif_kerjasama',
      'mitra_siap'
    )
  ),
  estimasi_nilai_juta_rp INTEGER NOT NULL DEFAULT 0 CHECK (estimasi_nilai_juta_rp >= 0),
  garis_lintang REAL,
  garis_bujur REAL,
  catatan_lapangan TEXT NOT NULL DEFAULT '',
  dibuat_oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS indeks_klien_kategori_kota
  ON klien (kategori, kota_provinsi);

CREATE TABLE IF NOT EXISTS riwayat_klien (
  id TEXT PRIMARY KEY,
  id_klien TEXT NOT NULL,
  judul TEXT NOT NULL,
  detail TEXT NOT NULL,
  kategori TEXT NOT NULL DEFAULT 'Catatan Aktivitas',
  tanggal TEXT,
  respon TEXT,
  oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  FOREIGN KEY (id_klien) REFERENCES klien(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS indeks_riwayat_klien_induk
  ON riwayat_klien (id_klien, dibuat_pada DESC);

CREATE TABLE IF NOT EXISTS dokumen_terkirim_klien (
  id TEXT PRIMARY KEY,
  id_klien TEXT NOT NULL,
  nama_berkas TEXT NOT NULL,
  kategori_dokumen TEXT NOT NULL CHECK (
    kategori_dokumen IN (
      'Penawaran',
      'MOU / Kontrak',
      'Purchase Order',
      'Invoice / Tagihan',
      'Katalog / Brosur',
      'Lainnya'
    )
  ),
  tanggal_kirim TEXT NOT NULL,
  catatan TEXT NOT NULL DEFAULT '',
  tautan_eksternal TEXT,
  nama_berkas_lampiran TEXT,
  tipe_mime TEXT,
  ukuran_byte INTEGER,
  dikirim_oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  FOREIGN KEY (id_klien) REFERENCES klien(id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 11. DATABASE LAYANAN PELANGGAN (MATRIKS 6 LINI SOLUSI PER PERUSAHAAN)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pelanggan_solusi (
  id TEXT PRIMARY KEY,
  nama_pelanggan TEXT NOT NULL,
  industri_perusahaan TEXT NOT NULL,
  kontak TEXT NOT NULL DEFAULT '',
  nama_pic TEXT NOT NULL DEFAULT '',
  jabatan_pic TEXT NOT NULL DEFAULT '',
  catatan_umum TEXT NOT NULL DEFAULT '',
  dibuat_oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS layanan_pelanggan (
  id TEXT PRIMARY KEY,
  id_pelanggan TEXT NOT NULL,
  kunci_layanan TEXT NOT NULL CHECK (
    kunci_layanan IN ('crm', 'hris', 'finance', 'it_produk', 'cetakan', 'printing_mesin')
  ),
  status TEXT NOT NULL DEFAULT 'belum' CHECK (
    status IN ('belum', 'ditawarkan', 'proses', 'disetujui', 'ditolak')
  ),
  detail_progres TEXT NOT NULL DEFAULT '',
  estimasi_nilai_rp INTEGER,
  kompetitor_nama_produk TEXT,
  kompetitor_penyedia TEXT,
  kompetitor_lama_kontrak TEXT,
  kompetitor_estimasi_harga_rp INTEGER,
  diperbarui_oleh_nama TEXT,
  diperbarui_pada TEXT NOT NULL,
  UNIQUE (id_pelanggan, kunci_layanan),
  FOREIGN KEY (id_pelanggan) REFERENCES pelanggan_solusi(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS riwayat_layanan_pelanggan (
  id TEXT PRIMARY KEY,
  id_layanan_pelanggan TEXT NOT NULL,
  kegiatan TEXT CHECK (
    kegiatan IS NULL OR kegiatan IN (
      'penawaran', 'meeting', 'demo', 'follow_up', 'kunjungan', 'negosiasi', 'lainnya'
    )
  ),
  status TEXT NOT NULL CHECK (
    status IN ('belum', 'ditawarkan', 'proses', 'disetujui', 'ditolak')
  ),
  status_sebelumnya TEXT CHECK (
    status_sebelumnya IS NULL OR status_sebelumnya IN ('belum', 'ditawarkan', 'proses', 'disetujui', 'ditolak')
  ),
  detail TEXT NOT NULL,
  tanggal_penawaran TEXT,
  respon TEXT,
  estimasi_nilai_rp INTEGER,
  estimasi_nilai_sebelumnya_rp INTEGER,
  oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  FOREIGN KEY (id_layanan_pelanggan) REFERENCES layanan_pelanggan(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS indeks_riwayat_layanan_induk
  ON riwayat_layanan_pelanggan (id_layanan_pelanggan, dibuat_pada DESC);

-- ----------------------------------------------------------------------------
-- 12. DATABASE MITRA / PRINSIPAL, PRODUK, RIWAYAT & DOKUMEN TERKIRIM
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mitra (
  id TEXT PRIMARY KEY,
  nama_mitra TEXT NOT NULL,
  kategori_utama TEXT NOT NULL,
  tingkat_kemitraan TEXT NOT NULL CHECK (
    tingkat_kemitraan IN (
      'distributor_resmi',
      'authorized_partner',
      'oem_factory',
      'supplier_langsung'
    )
  ),
  status_kerjasama TEXT NOT NULL DEFAULT 'lead' CHECK (
    status_kerjasama IN ('lead', 'aktif', 'prioritas')
  ),
  kota_negara TEXT NOT NULL,
  provinsi_id TEXT,
  provinsi TEXT,
  kota_kab_id TEXT,
  kota_kab TEXT,
  kecamatan_id TEXT,
  kecamatan TEXT,
  desa_kelurahan_id TEXT,
  desa_kelurahan TEXT,
  detail_jalan TEXT,
  rt TEXT,
  rw TEXT,
  kode_pos TEXT,
  garis_lintang REAL,
  garis_bujur REAL,
  situs_web TEXT,
  telepon_perusahaan TEXT,
  whatsapp_perusahaan TEXT,
  email_perusahaan TEXT,
  nama_pic TEXT,
  jabatan_pic TEXT,
  whatsapp_pic TEXT,
  email_pic TEXT,
  kontak_ringkas TEXT NOT NULL DEFAULT '',
  catatan_umum TEXT NOT NULL DEFAULT '',
  dibuat_oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS indeks_mitra_status_tingkat
  ON mitra (status_kerjasama, tingkat_kemitraan);

CREATE TABLE IF NOT EXISTS produk_mitra (
  id TEXT PRIMARY KEY,
  id_mitra TEXT NOT NULL,
  nama_produk TEXT NOT NULL,
  kode_sku TEXT NOT NULL,
  spesialisasi TEXT CHECK (
    spesialisasi IS NULL OR spesialisasi IN (
      'dms', 'sms', 'hris', 'it_produk', 'cetakan', 'printing_toner'
    )
  ),
  kategori_produk TEXT NOT NULL,
  satuan TEXT NOT NULL,
  minimal_order INTEGER NOT NULL DEFAULT 1 CHECK (minimal_order >= 1),
  harga_mitra_rp INTEGER NOT NULL DEFAULT 0 CHECK (harga_mitra_rp >= 0),
  harga_jual_rp INTEGER NOT NULL DEFAULT 0 CHECK (harga_jual_rp >= 0),
  garansi_sla TEXT NOT NULL DEFAULT '',
  spesifikasi TEXT NOT NULL DEFAULT '',
  aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
  diperbarui_oleh_nama TEXT NOT NULL,
  diperbarui_pada TEXT NOT NULL,
  FOREIGN KEY (id_mitra) REFERENCES mitra(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS indeks_produk_mitra_induk
  ON produk_mitra (id_mitra, aktif);

CREATE TABLE IF NOT EXISTS riwayat_mitra (
  id TEXT PRIMARY KEY,
  id_mitra TEXT NOT NULL,
  kategori TEXT NOT NULL CHECK (
    kategori IN (
      'pendaftaran',
      'status_kemitraan',
      'produk_baru',
      'pembaruan_harga',
      'negosiasi',
      'pembelian_po'
    )
  ),
  tanggal TEXT,
  judul TEXT NOT NULL,
  detail TEXT NOT NULL,
  respon TEXT,
  id_produk TEXT,
  nama_produk TEXT,
  harga_lama_rp INTEGER,
  harga_baru_rp INTEGER,
  status_lama TEXT CHECK (status_lama IS NULL OR status_lama IN ('lead', 'aktif', 'prioritas')),
  status_baru TEXT CHECK (status_baru IS NULL OR status_baru IN ('lead', 'aktif', 'prioritas')),
  oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  FOREIGN KEY (id_mitra) REFERENCES mitra(id) ON DELETE CASCADE,
  FOREIGN KEY (id_produk) REFERENCES produk_mitra(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS indeks_riwayat_mitra_induk
  ON riwayat_mitra (id_mitra, dibuat_pada DESC);

CREATE TABLE IF NOT EXISTS dokumen_terkirim_mitra (
  id TEXT PRIMARY KEY,
  id_mitra TEXT NOT NULL,
  nama_berkas TEXT NOT NULL,
  kategori_dokumen TEXT NOT NULL CHECK (
    kategori_dokumen IN (
      'Penawaran',
      'MOU / Kontrak',
      'Purchase Order',
      'Invoice / Tagihan',
      'Katalog / Brosur',
      'Lainnya'
    )
  ),
  tanggal_kirim TEXT NOT NULL,
  catatan TEXT NOT NULL DEFAULT '',
  tautan_eksternal TEXT,
  nama_berkas_lampiran TEXT,
  tipe_mime TEXT,
  ukuran_byte INTEGER,
  dikirim_oleh_nama TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL,
  FOREIGN KEY (id_mitra) REFERENCES mitra(id) ON DELETE CASCADE
);
