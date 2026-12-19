-- ============================================================================
-- SEED DATA: Log Audit Aktivitas Admin
-- PT Galaksi Mitra Gemilang (GMG) — Cloudflare D1 / SQLite
-- Berkas pasangan JSON: public/code/test/log-audit.json
-- Catatan: Fleksibel & aman terhadap FOREIGN KEY — jika id_pelaku ada di
-- tabel pengguna maka dipakai, jika belum ada otomatis diisi NULL.
-- ============================================================================

PRAGMA foreign_keys = ON;
-- Tabel: log_audit (1 baris)
INSERT INTO log_audit (id, id_pelaku, email_pelaku, peran_pelaku, aksi, jenis_sumber_daya, id_sumber_daya, detail_json, dibuat_pada)
VALUES (
  'aud-seed-001',
  (SELECT id FROM pengguna WHERE id = 'usr-gmg-direktur' LIMIT 1),
  'pt.gmg.id@gmail.com',
  'super_admin',
  'INISIALISASI_SKEMA_DATABASE',
  'sistem',
  'schema-v1',
  '{"keterangan":"Inisialisasi awal database SQL Cloudflare D1 GMG"}',
  '2026-12-19T06:00:00.000Z'
)
ON CONFLICT(id) DO UPDATE SET
  id_pelaku = COALESCE(excluded.id_pelaku, log_audit.id_pelaku),
  email_pelaku = excluded.email_pelaku,
  peran_pelaku = excluded.peran_pelaku,
  aksi = excluded.aksi,
  jenis_sumber_daya = excluded.jenis_sumber_daya,
  id_sumber_daya = excluded.id_sumber_daya,
  detail_json = excluded.detail_json;
