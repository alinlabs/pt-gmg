-- ============================================================================
-- SEED DATA: Catatan Umum Tim & Lampiran Gambar ImageKit.io
-- PT Galaksi Mitra Gemilang (GMG) — Cloudflare D1 / SQLite
-- Berkas pasangan JSON: public/code/test/catatan.json
-- Catatan: Fleksibel & aman terhadap FOREIGN KEY — jika id_penulis ada di
-- tabel pengguna maka dipakai, jika belum ada otomatis diisi NULL.
-- Menggunakan ON CONFLICT(id) DO UPDATE agar tidak menghapus lampiran gambar.
-- ============================================================================

PRAGMA foreign_keys = ON;
-- Tabel: catatan (2 baris)
INSERT INTO catatan (id, judul, kategori, isi, disematkan, status, id_penulis, nama_penulis, dibuat_pada, diperbarui_pada)
VALUES (
  'cat-seed-001',
  'Koordinasi Reaktivasi Rekening PT & Persiapan e-Faktur',
  'Rapat & Koordinasi',
  'Pastikan seluruh salinan Akta Pendirian, SK AHU terbaru, NIB OSS RBA, NPWP Badan, dan KTP pengurus sudah diarsipkan di G-Drive sebelum jadwal kunjungan bank dan konsultan pajak.',
  1,
  'terbuka',
  (SELECT id FROM pengguna WHERE id = 'usr-gmg-direktur' LIMIT 1),
  'Harry Manaek Gultom',
  '2026-12-16T09:00:00.000Z',
  '2026-12-16T09:00:00.000Z'
)
ON CONFLICT(id) DO UPDATE SET
  judul = excluded.judul,
  kategori = excluded.kategori,
  isi = excluded.isi,
  disematkan = excluded.disematkan,
  status = excluded.status,
  id_penulis = COALESCE(excluded.id_penulis, catatan.id_penulis),
  nama_penulis = excluded.nama_penulis,
  diperbarui_pada = excluded.diperbarui_pada;

INSERT INTO catatan (id, judul, kategori, isi, disematkan, status, id_penulis, nama_penulis, dibuat_pada, diperbarui_pada)
VALUES (
  'cat-seed-002',
  'Tindak Lanjut Penawaran IFP 75" Yayasan Pelita Bangsa',
  'Tindak Lanjut Klien',
  'Kirim revisi quotation bundel bracket & instalasi 6 unit IFP 75 inci paling lambat minggu ini dengan opsi termin pembayaran 2 tahap.',
  0,
  'terbuka',
  (SELECT id FROM pengguna WHERE id = 'usr-gmg-sales' LIMIT 1),
  'Tim Sales & Kemitraan B2B',
  '2026-12-18T11:20:00.000Z',
  '2026-12-18T11:20:00.000Z'
)
ON CONFLICT(id) DO UPDATE SET
  judul = excluded.judul,
  kategori = excluded.kategori,
  isi = excluded.isi,
  disematkan = excluded.disematkan,
  status = excluded.status,
  id_penulis = COALESCE(excluded.id_penulis, catatan.id_penulis),
  nama_penulis = excluded.nama_penulis,
  diperbarui_pada = excluded.diperbarui_pada;
