-- ============================================================================
-- SEED DATA: Rencana Anggaran 3 Bulan
-- PT Galaksi Mitra Gemilang (GMG) — Cloudflare D1 / SQLite
-- Berkas pasangan JSON: public/code/test/rencana-anggaran.json
-- ============================================================================

PRAGMA foreign_keys = ON;
-- Tabel: rencana_anggaran (5 baris)
INSERT OR REPLACE INTO rencana_anggaran (id, pos_anggaran, tipe, keterangan, anggaran_rp, bulan_1_rp, bulan_2_rp, bulan_3_rp, kustom, dibuat_pada, diperbarui_pada) VALUES ('bud-legal', 'Biaya Legal & Pajak', 'biaya', 'Reaktivasi e-Faktur, konsultan pajak/notaris, penyesuaian KBLI OSS RBA.', 0, 0, 0, 0, 0, '2026-12-01T08:00:00.000Z', '2026-12-19T06:00:00.000Z');
INSERT OR REPLACE INTO rencana_anggaran (id, pos_anggaran, tipe, keterangan, anggaran_rp, bulan_1_rp, bulan_2_rp, bulan_3_rp, kustom, dibuat_pada, diperbarui_pada) VALUES ('bud-kantor', 'Biaya Kantor & Digital', 'biaya', 'Sewa ruang komersial / VO zona komersial, domain, hosting, dan sistem internal.', 0, 0, 0, 0, 0, '2026-12-01T08:00:00.000Z', '2026-12-19T06:00:00.000Z');
INSERT OR REPLACE INTO rencana_anggaran (id, pos_anggaran, tipe, keterangan, anggaran_rp, bulan_1_rp, bulan_2_rp, bulan_3_rp, kustom, dibuat_pada, diperbarui_pada) VALUES ('bud-marketing', 'Biaya Pemasaran & Transport', 'biaya', 'Pertemuan klien, sampel cetak/signage, serta mobilisasi survei lapangan.', 0, 0, 0, 0, 0, '2026-12-01T08:00:00.000Z', '2026-12-19T06:00:00.000Z');
INSERT OR REPLACE INTO rencana_anggaran (id, pos_anggaran, tipe, keterangan, anggaran_rp, bulan_1_rp, bulan_2_rp, bulan_3_rp, kustom, dibuat_pada, diperbarui_pada) VALUES ('bud-gaji', 'Gaji / Fee Tim Inti', 'biaya', 'Skema lean operasional (komponen pokok minimal + skema komisi closing).', 0, 0, 0, 0, 0, '2026-12-01T08:00:00.000Z', '2026-12-19T06:00:00.000Z');
INSERT OR REPLACE INTO rencana_anggaran (id, pos_anggaran, tipe, keterangan, anggaran_rp, bulan_1_rp, bulan_2_rp, bulan_3_rp, kustom, dibuat_pada, diperbarui_pada) VALUES ('bud-omzet', 'Target Omzet (Revenue)', 'target_omzet', 'Target penjualan kotor gabungan GMG Technology dan RuangKarya by GMG.', 0, 0, 0, 0, 0, '2026-12-01T08:00:00.000Z', '2026-12-19T06:00:00.000Z');
