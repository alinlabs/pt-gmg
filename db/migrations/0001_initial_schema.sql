-- Migrasi 0001: Skema inti identitas situs, layanan, pengguna admin, sesi, dan audit log
-- Target: Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS pengaturan_situs (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nama_resmi TEXT NOT NULL,
  nama_singkat TEXT NOT NULL,
  tahun_berdiri INTEGER NOT NULL,
  kota_berdiri TEXT NOT NULL,
  domain_utama TEXT NOT NULL,
  ringkasan_perusahaan TEXT NOT NULL,
  kontak_publik_tersedia INTEGER NOT NULL DEFAULT 0 CHECK (kontak_publik_tersedia IN (0, 1)),
  email_resmi TEXT,
  telepon_resmi TEXT,
  alamat_kantor_resmi TEXT,
  tautan_sosial_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS layanan (
  id TEXT PRIMARY KEY,
  urutan INTEGER NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  ringkasan TEXT NOT NULL,
  konteks_kebutuhan TEXT NOT NULL,
  cakupan_json TEXT NOT NULL,
  fitur_spesifik_json TEXT NOT NULL DEFAULT '[]',
  alur_kerja_json TEXT NOT NULL,
  keluaran_realistis_json TEXT NOT NULL,
  sasaran_organisasi_json TEXT NOT NULL,
  prasyarat_batasan_json TEXT NOT NULL,
  catatan_lingkup TEXT,
  seo_title TEXT NOT NULL,
  seo_description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pengguna_admin (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('viewer', 'editor', 'admin', 'super_admin')),
  aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pengguna_admin_role ON pengguna_admin (role, aktif);

CREATE TABLE IF NOT EXISTS sesi_admin (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  ip_hint TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES pengguna_admin(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sesi_admin_user ON sesi_admin (user_id, expires_at);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  detail_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_resource ON audit_log (resource_type, resource_id);
