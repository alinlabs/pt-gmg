-- ============================================================================
-- SEED DATA: Data Pengguna & Login Admin
-- PT Galaksi Mitra Gemilang (GMG) — Cloudflare D1 / SQLite
-- Berkas pasangan JSON: public/code/test/pengguna.json
-- Catatan: Menggunakan ON CONFLICT(id) DO UPDATE agar tidak menghapus sesi
-- atau memicu ON DELETE SET NULL pada catatan/log_audit yang sudah ada.
-- ============================================================================

PRAGMA foreign_keys = ON;
-- Tabel: pengguna (3 baris)
INSERT INTO pengguna (id, email, nama_lengkap, kata_sandi_hash, peran, aktif, dibuat_pada, diperbarui_pada)
VALUES ('usr-gmg-direktur', 'pt.gmg.id@gmail.com', 'Harry Manaek Gultom', 'pbkdf2_sha256$100000$bd0b3e358ee774f67ce570c48e265a3e$b64c1db99c3eb464f4df6888a4354126923f74f578d8146b18770cea8088ec32', 'super_admin', 1, '2026-12-01T08:00:00.000Z', '2026-12-19T06:00:00.000Z')
ON CONFLICT(id) DO UPDATE SET
  email = excluded.email,
  nama_lengkap = excluded.nama_lengkap,
  peran = excluded.peran,
  aktif = excluded.aktif,
  diperbarui_pada = excluded.diperbarui_pada;

INSERT INTO pengguna (id, email, nama_lengkap, kata_sandi_hash, peran, aktif, dibuat_pada, diperbarui_pada)
VALUES ('usr-gmg-admin-keuangan', 'finance@pt-gmg.com', 'Tim Keuangan & Administrasi', '$NONAKTIF_ATUR_VIA_API_BOOTSTRAP$', 'admin', 1, '2026-12-02T08:00:00.000Z', '2026-12-19T06:00:00.000Z')
ON CONFLICT(id) DO UPDATE SET
  email = excluded.email,
  nama_lengkap = excluded.nama_lengkap,
  peran = excluded.peran,
  aktif = excluded.aktif,
  diperbarui_pada = excluded.diperbarui_pada;

INSERT INTO pengguna (id, email, nama_lengkap, kata_sandi_hash, peran, aktif, dibuat_pada, diperbarui_pada)
VALUES ('usr-gmg-sales', 'sales@pt-gmg.com', 'Tim Sales & Kemitraan B2B', '$NONAKTIF_ATUR_VIA_API_BOOTSTRAP$', 'editor', 1, '2026-12-03T08:00:00.000Z', '2026-12-19T06:00:00.000Z')
ON CONFLICT(id) DO UPDATE SET
  email = excluded.email,
  nama_lengkap = excluded.nama_lengkap,
  peran = excluded.peran,
  aktif = excluded.aktif,
  diperbarui_pada = excluded.diperbarui_pada;
