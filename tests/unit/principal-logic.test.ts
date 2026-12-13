import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINT_PRINCIPAL_SEED } from '@/data/principal-seed';
import {
  appendPrincipalHistory,
  buildPrincipalCsv,
  computePrincipalPriceRange,
  computePrincipalSummary,
  computeProductMarginPersen,
  createPrincipalRecord,
  filterPrincipalRecords,
  normalizePrincipalRecord,
  removePrincipalProduct,
  updatePrincipalProfile,
  upsertPrincipalProduct,
} from '@/services/principal-logic';

test('createPrincipalRecord memvalidasi input wajib dan membuat catatan history pendaftaran awal', () => {
  const invalid = createPrincipalRecord({
    namaPrincipal: 'A',
    kategoriUtama: 'IT',
    tierKemitraan: 'distributor_resmi',
    statusKerjasama: 'aktif',
    kotaNegara: 'Jakarta',
    namaPic: 'Budi',
    jabatanPic: 'Manager',
    kontak: '081234',
    createdByNama: 'Harry',
  });
  assert.equal(invalid.ok, false);

  const created = createPrincipalRecord({
    namaPrincipal: 'PT Mitra Server Jaya',
    kategoriUtama: 'Server & Storage',
    tierKemitraan: 'distributor_resmi',
    statusKerjasama: 'aktif',
    kotaNegara: 'Jakarta Pusat, Indonesia',
    namaPic: 'Dewi Lestari',
    jabatanPic: 'Channel Manager',
    kontak: '0812-8800-9911',
    catatanUmum: 'Term TOP 14 hari untuk proyek enterprise.',
    createdByNama: 'Harry Manaek Gultom',
    createdAtIso: '2026-12-01T08:00:00.000Z',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.record.produk.length, 0);
  assert.equal(created.record.riwayat.length, 1);
  assert.equal(created.record.riwayat[0]?.kategori, 'pendaftaran');
  assert.equal(created.record.riwayat[0]?.statusBaru, 'aktif');
});

test('upsertPrincipalProduct menambah produk dengan harga dan mencatat pembaruan harga ke history secara append-only', () => {
  const baseRes = createPrincipalRecord({
    namaPrincipal: 'PT IndoCore OEM',
    kategoriUtama: 'IFP & PC AIO',
    tierKemitraan: 'oem_factory',
    statusKerjasama: 'evaluasi',
    kotaNegara: 'Bekasi',
    namaPic: 'Hendra',
    jabatanPic: 'Director',
    kontak: '0811-1234-5678',
    createdByNama: 'Harry',
    createdAtIso: '2026-12-01T08:00:00.000Z',
  });
  assert.equal(baseRes.ok, true);
  if (!baseRes.ok) return;

  const addedRes = upsertPrincipalProduct(baseRes.record, {
    id: 'prd-1',
    namaProduk: 'IFP 75 Inch 4K',
    sku: 'IC-75',
    kategoriProduk: 'Hardware Pendidikan',
    satuan: 'Unit',
    hargaPrincipalRp: 25_000_000,
    hargaJualRp: 32_000_000,
    garansiSla: '3 Tahun',
    updatedByNama: 'Harry',
    nowIso: '2026-12-02T09:00:00.000Z',
  });
  assert.equal(addedRes.ok, true);
  if (!addedRes.ok) return;

  assert.equal(addedRes.record.produk.length, 1);
  assert.equal(addedRes.record.riwayat.length, 2);
  assert.equal(addedRes.record.riwayat[0]?.kategori, 'produk_baru');
  assert.equal(addedRes.record.riwayat[0]?.hargaBaruRp, 25_000_000);

  // Update harga produk -> wajib mencatat hargaLamaRp & hargaBaruRp ke riwayat baru
  const repricedRes = upsertPrincipalProduct(addedRes.record, {
    id: 'prd-1',
    namaProduk: 'IFP 75 Inch 4K',
    sku: 'IC-75',
    kategoriProduk: 'Hardware Pendidikan',
    satuan: 'Unit',
    hargaPrincipalRp: 23_500_000,
    hargaJualRp: 31_000_000,
    catatanPerubahan: 'Diskon volume kuartal 1',
    updatedByNama: 'Harry',
    nowIso: '2026-12-05T10:00:00.000Z',
  });
  assert.equal(repricedRes.ok, true);
  if (!repricedRes.ok) return;

  assert.equal(repricedRes.record.produk[0]?.hargaPrincipalRp, 23_500_000);
  assert.equal(repricedRes.record.riwayat.length, 3);
  assert.equal(repricedRes.record.riwayat[0]?.kategori, 'pembaruan_harga');
  assert.equal(repricedRes.record.riwayat[0]?.hargaLamaRp, 25_000_000);
  assert.equal(repricedRes.record.riwayat[0]?.hargaBaruRp, 23_500_000);
  assert.ok(repricedRes.record.riwayat[0]?.detail.includes('Diskon volume kuartal 1'));

  // Hapus produk tetap menambah catatan di history
  const afterRemove = removePrincipalProduct(
    repricedRes.record,
    'prd-1',
    'Harry',
    '2026-12-06T11:00:00.000Z',
  );
  assert.equal(afterRemove.produk.length, 0);
  assert.equal(afterRemove.riwayat.length, 4);
});

test('updatePrincipalProfile dan appendPrincipalHistory menjaga urutan kronologis riwayat tanpa menimpa catatan lama', () => {
  const baseRes = createPrincipalRecord({
    namaPrincipal: 'PT PrintPro',
    kategoriUtama: 'Printing Mesin',
    tierKemitraan: 'authorized_partner',
    statusKerjasama: 'evaluasi',
    kotaNegara: 'Tangerang',
    namaPic: 'Darmawan',
    jabatanPic: 'Manager',
    kontak: '0815-6640-1182',
    createdByNama: 'Harry',
    createdAtIso: '2026-12-01T08:00:00.000Z',
  });
  assert.equal(baseRes.ok, true);
  if (!baseRes.ok) return;

  const updatedProfile = updatePrincipalProfile(baseRes.record, {
    namaPrincipal: 'PT PrintPro',
    kategoriUtama: 'Printing Mesin',
    tierKemitraan: 'authorized_partner',
    statusKerjasama: 'mou_kontrak',
    kotaNegara: 'Tangerang',
    namaPic: 'Darmawan',
    jabatanPic: 'Manager',
    kontak: '0815-6640-1182',
    catatanUmum: 'MOU sewa fleet disepakati.',
    updatedByNama: 'Harry',
    nowIso: '2026-12-03T14:00:00.000Z',
  });
  assert.equal(updatedProfile.ok, true);
  if (!updatedProfile.ok) return;

  assert.equal(updatedProfile.record.riwayat.length, 2);
  assert.equal(updatedProfile.record.riwayat[0]?.statusLama, 'evaluasi');
  assert.equal(updatedProfile.record.riwayat[0]?.statusBaru, 'mou_kontrak');

  const appended = appendPrincipalHistory(updatedProfile.record, {
    kategori: 'pembelian_po',
    judul: 'PO Pertama Mesin A3',
    produkNama: 'Mesin A3 Color 35 ppm',
    detail: 'Penerbitan PO 2 unit sewa fleet kantor pusat.',
    olehNama: 'Harry',
    nowIso: '2026-12-04T15:00:00.000Z',
  });
  assert.equal(appended.ok, true);
  if (!appended.ok) return;

  assert.equal(appended.record.riwayat.length, 3);
  assert.equal(appended.record.riwayat[0]?.judul, 'PO Pertama Mesin A3');
  assert.equal(appended.record.riwayat[2]?.kategori, 'pendaftaran');
});

test('filterPrincipalRecords, computePrincipalSummary, margin, priceRange, dan buildPrincipalCsv bekerja konsisten pada seed', () => {
  const normalized = BLUEPRINT_PRINCIPAL_SEED.map(normalizePrincipalRecord);
  const summary = computePrincipalSummary(normalized);
  assert.equal(summary.totalPrincipal, 4);
  assert.equal(summary.aktifDanMou, 3);
  assert.equal(summary.totalProduk, 7);
  assert.ok(summary.totalRiwayat >= 9);
  assert.ok(summary.rataRataMarginPersen > 15);

  assert.equal(computeProductMarginPersen(20_000_000, 25_000_000), 20);
  const range = computePrincipalPriceRange(normalized[0]!.produk);
  assert.deepEqual(range, { minRp: 7_450_000, maxRp: 24_500_000 });

  // Filter berdasarkan nama produk di dalam principal
  const byProduct = filterPrincipalRecords(normalized, { q: 'Rack Server 2U' });
  assert.equal(byProduct.length, 1);
  assert.equal(byProduct[0]?.id, 'prc-seed-netsphere-dist');

  // Filter berdasarkan catatan history
  const byHistory = filterPrincipalRecords(normalized, {
    q: 'Uji Sampel Warna',
  });
  assert.equal(byHistory.length, 1);
  assert.equal(byHistory[0]?.id, 'prc-seed-karya-cetak');

  const csv = buildPrincipalCsv(normalized);
  assert.ok(csv.includes('Nama Principal'));
  assert.ok(csv.includes('PT IndoCore Display & OEM Factory'));
  assert.ok(csv.includes('24.500.000'));
});
