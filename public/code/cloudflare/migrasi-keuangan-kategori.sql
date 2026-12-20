-- ============================================================================
-- MIGRASI AMAN TABEL KEUANGAN (Cloudflare D1 / SQLite)
-- Menghapus constraint CHECK (kategori_pos IN (...)) lama dan menambahkan
-- kolom terbaru tanpa menghapus data transaksi yang sudah ada.
-- ============================================================================

PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS keuangan_migrasi_tmp;

CREATE TABLE keuangan_migrasi_tmp (
  id TEXT PRIMARY KEY,
  tanggal TEXT NOT NULL,
  jenis TEXT NOT NULL CHECK (jenis IN ('rencana', 'pemasukan', 'pengeluaran')),
  kategori_pos TEXT NOT NULL CHECK (length(trim(kategori_pos)) > 0),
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

INSERT INTO keuangan_migrasi_tmp (
  id, tanggal, jenis, kategori_pos, divisi, deskripsi, nominal_rp,
  referensi_dokumen, id_rencana, url_bukti_imagekit, nama_berkas_bukti,
  id_berkas_imagekit, dicatat_oleh_nama, dibuat_pada, diperbarui_pada
)
SELECT
  id,
  tanggal,
  CASE WHEN lower(trim(jenis)) IN ('rencana', 'pemasukan', 'pengeluaran') THEN lower(trim(jenis)) ELSE 'pengeluaran' END,
  COALESCE(NULLIF(trim(kategori_pos), ''), 'Umum'),
  CASE WHEN lower(trim(divisi)) IN ('korporat', 'gmg_technology', 'ruangkarya') THEN lower(trim(divisi)) ELSE 'korporat' END,
  deskripsi,
  CASE WHEN CAST(nominal_rp AS INTEGER) > 0 THEN CAST(nominal_rp AS INTEGER) ELSE 1 END,
  COALESCE(referensi_dokumen, ''),
  CASE WHEN lower(trim(jenis)) = 'pengeluaran' AND id_rencana IS NOT NULL AND id_rencana != id AND EXISTS (SELECT 1 FROM keuangan p WHERE p.id = keuangan.id_rencana) THEN id_rencana ELSE NULL END,
  url_bukti_imagekit,
  nama_berkas_bukti,
  id_berkas_imagekit,
  COALESCE(NULLIF(trim(dicatat_oleh_nama), ''), 'Admin GMG'),
  COALESCE(NULLIF(trim(dibuat_pada), ''), CURRENT_TIMESTAMP),
  COALESCE(NULLIF(trim(diperbarui_pada), ''), CURRENT_TIMESTAMP)
FROM keuangan;

DROP TABLE keuangan;
ALTER TABLE keuangan_migrasi_tmp RENAME TO keuangan;

CREATE INDEX IF NOT EXISTS indeks_keuangan_jenis_tanggal
  ON keuangan (jenis, tanggal DESC);
CREATE INDEX IF NOT EXISTS indeks_keuangan_rencana
  ON keuangan (id_rencana);

PRAGMA foreign_keys = ON;
