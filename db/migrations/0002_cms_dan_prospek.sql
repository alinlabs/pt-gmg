-- Migrasi 0002: Skema CMS berita, taksonomi, portofolio, media R2, dokumen legal, dan kontak masuk
-- Target: Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS kategori_berita (
  slug TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  deskripsi TEXT NOT NULL,
  layanan_slug_terkait TEXT,
  FOREIGN KEY (layanan_slug_terkait) REFERENCES layanan(slug) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS tag_berita (
  slug TEXT PRIMARY KEY,
  nama TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS berita (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  slug_lama_json TEXT NOT NULL DEFAULT '[]',
  judul TEXT NOT NULL,
  ringkasan TEXT NOT NULL,
  isi TEXT NOT NULL,
  kategori TEXT NOT NULL,
  kategori_slug TEXT NOT NULL,
  penulis TEXT NOT NULL,
  editor TEXT,
  gambar_utama_url TEXT,
  gambar_alt TEXT,
  og_image_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'approved', 'scheduled', 'published', 'archived')),
  tanggal_kejadian TEXT,
  tanggal_publikasi TEXT,
  tanggal_terjadwal TEXT,
  tanggal_pembaruan TEXT,
  seo_title TEXT NOT NULL,
  seo_description TEXT NOT NULL,
  canonical_url TEXT,
  created_by TEXT,
  updated_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (kategori_slug) REFERENCES kategori_berita(slug) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_berita_status_pub ON berita (status, tanggal_publikasi DESC);
CREATE INDEX IF NOT EXISTS idx_berita_kategori ON berita (kategori_slug, status);

CREATE TABLE IF NOT EXISTS berita_tag (
  berita_id TEXT NOT NULL,
  tag_slug TEXT NOT NULL,
  PRIMARY KEY (berita_id, tag_slug),
  FOREIGN KEY (berita_id) REFERENCES berita(id) ON DELETE CASCADE,
  FOREIGN KEY (tag_slug) REFERENCES tag_berita(slug) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS referensi_berita (
  id TEXT PRIMARY KEY,
  berita_id TEXT NOT NULL,
  judul TEXT NOT NULL,
  url TEXT NOT NULL,
  penerbit TEXT NOT NULL,
  tanggal_publikasi TEXT,
  FOREIGN KEY (berita_id) REFERENCES berita(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS portofolio (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  judul TEXT NOT NULL,
  layanan_slug TEXT NOT NULL,
  kategori_industri TEXT NOT NULL,
  ringkasan_kebutuhan TEXT NOT NULL,
  lingkup_pekerjaan TEXT NOT NULL,
  hasil_terverifikasi TEXT NOT NULL,
  periode TEXT,
  nama_klien TEXT,
  izin_publikasi INTEGER NOT NULL DEFAULT 0 CHECK (izin_publikasi IN (0, 1)),
  gambar_utama_url TEXT,
  gambar_alt TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'approved', 'scheduled', 'published', 'archived')),
  seo_title TEXT NOT NULL,
  seo_description TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (layanan_slug) REFERENCES layanan(slug) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_portofolio_publik ON portofolio (status, izin_publikasi, layanan_slug);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  bucket_scope TEXT NOT NULL CHECK (bucket_scope IN ('public', 'private')),
  object_key TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size > 0),
  alt_text TEXT NOT NULL DEFAULT '',
  uploaded_by TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_scope ON media (bucket_scope, created_at DESC);

CREATE TABLE IF NOT EXISTS dokumen_legal (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  judul TEXT NOT NULL,
  jenis_dokumen TEXT NOT NULL,
  ringkasan TEXT NOT NULL,
  nomor_referensi_publik TEXT,
  tanggal_terbit TEXT,
  penerbit TEXT,
  media_id TEXT,
  url_preview TEXT,
  url_unduh TEXT,
  izin_publikasi INTEGER NOT NULL DEFAULT 0 CHECK (izin_publikasi IN (0, 1)),
  sensitif INTEGER NOT NULL DEFAULT 1 CHECK (sensitif IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'approved', 'scheduled', 'published', 'archived')),
  updated_at TEXT NOT NULL,
  FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS kontak_masuk (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  organisasi TEXT,
  email TEXT,
  telepon TEXT,
  layanan_slug TEXT NOT NULL,
  layanan_nama TEXT NOT NULL,
  fitur_spesifik TEXT,
  ringkasan_kebutuhan TEXT NOT NULL,
  persetujuan_privasi INTEGER NOT NULL CHECK (persetujuan_privasi = 1),
  status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'diproses', 'dihubungi', 'selesai', 'spam_diarsipkan')),
  waktu_masuk TEXT NOT NULL,
  catatan_internal TEXT
);

CREATE INDEX IF NOT EXISTS idx_kontak_masuk_status ON kontak_masuk (status, waktu_masuk DESC);
