import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCloudflareMigrationExportPayload,
  computeBudgetSummary,
  computeFinanceSummary,
  computeMilestoneSummary,
  createSimpleBudgetPlanItem,
  createSimpleFinanceEntry,
  resolveBudgetAmountRp,
  sortDocsLatestFirst,
  sortFinanceLatestFirst,
  sortNotesPinnedFirst,
} from '../../src/services/local-portal-db';
import type {
  BudgetPlanRow,
  CatatanUmumRecord,
  DokumenFilingRecord,
  LeanFinanceEntry,
  MilestoneChecklistItem,
} from '../../src/types/blueprint';

test('createSimpleBudgetPlanItem validates input and sets simplified anggaranRp field', () => {
  const invalid = createSimpleBudgetPlanItem({
    tipe: 'biaya',
    pos: 'A',
    anggaranRp: 500_000,
  });
  assert.equal(invalid.ok, false);

  const created = createSimpleBudgetPlanItem({
    tipe: 'target_omzet',
    pos: 'Proyek Website & IT Q1',
    anggaranRp: 150_000_000,
  });
  assert.equal(created.ok, true);
  if (created.ok) {
    assert.equal(created.row.tipe, 'target_omzet');
    assert.equal(created.row.pos, 'Proyek Website & IT Q1');
    assert.equal(created.row.anggaranRp, 150_000_000);
    assert.equal(resolveBudgetAmountRp(created.row), 150_000_000);
  }
});

test('computeBudgetSummary computes pengeluaran, pemasukan target, and selisih accurately', () => {
  const rows: BudgetPlanRow[] = [
    {
      id: 'b1',
      pos: 'Operasional',
      tipe: 'biaya',
      keterangan: '',
      anggaranRp: 40_000_000,
      bulan1Rp: 40_000_000,
      bulan2Rp: 0,
      bulan3Rp: 0,
      custom: true,
    },
    {
      id: 'b2',
      pos: 'Legacy Multi-Bulan',
      tipe: 'biaya',
      keterangan: '',
      bulan1Rp: 5_000_000,
      bulan2Rp: 5_000_000,
      bulan3Rp: 0,
      custom: true,
    },
    {
      id: 'b3',
      pos: 'Target Proyek Klien',
      tipe: 'target_omzet',
      keterangan: '',
      anggaranRp: 120_000_000,
      bulan1Rp: 120_000_000,
      bulan2Rp: 0,
      bulan3Rp: 0,
      custom: true,
    },
  ];

  const summary = computeBudgetSummary(rows);
  assert.equal(summary.totalAnggaranPengeluaranRp, 50_000_000);
  assert.equal(summary.totalTargetPemasukanRp, 120_000_000);
  assert.equal(summary.selisihRencanaRp, 70_000_000);
});

test('createSimpleFinanceEntry validates simple 3-field payload and computeFinanceSummary sums saldo', () => {
  const zeroNominal = createSimpleFinanceEntry({
    jenis: 'pengeluaran',
    deskripsi: 'Kertas A4',
    nominalRp: 0,
    recordedByNama: 'Rizky',
  });
  assert.equal(zeroNominal.ok, false);

  const tx1 = createSimpleFinanceEntry({
    jenis: 'pemasukan',
    deskripsi: 'DP Proyek Klien',
    nominalRp: 25_000_000,
    recordedByNama: 'Rizky',
  });
  const tx2 = createSimpleFinanceEntry({
    jenis: 'pengeluaran',
    deskripsi: 'Beli kertas & printer kantor',
    nominalRp: 750_000,
    recordedByNama: 'Rizky',
  });

  assert.equal(tx1.ok, true);
  assert.equal(tx2.ok, true);
  if (tx1.ok && tx2.ok) {
    const entries: LeanFinanceEntry[] = [tx1.entry, tx2.entry];
    const summary = computeFinanceSummary(entries);
    assert.equal(summary.totalPemasukanRp, 25_000_000);
    assert.equal(summary.totalPengeluaranRp, 750_000);
    assert.equal(summary.saldoKasRp, 24_250_000);
  }
});

test('computeMilestoneSummary calculates tercapai, proses, belum, and rataRataPersen', () => {
  const list: MilestoneChecklistItem[] = [
    {
      id: 'm1',
      fase: 'Legalitas & Pajak',
      judul: 'Cek NIB',
      deskripsi: 'Cek OSS',
      pic: 'Direktur',
      targetWaktu: 'Minggu 1',
      status: 'tercapai',
      progresPersen: 100,
      buktiPencapaian: 'OK',
      updatedAtIso: '2026-01-01T00:00:00.000Z',
      updatedByNama: 'Admin',
    },
    {
      id: 'm2',
      fase: 'Komersial & 90 Hari',
      judul: 'Pipeline Klien',
      deskripsi: 'Kirim proposal',
      pic: 'Sales',
      targetWaktu: 'Minggu 3',
      status: 'proses',
      progresPersen: 50,
      buktiPencapaian: '',
      updatedAtIso: '2026-01-01T00:00:00.000Z',
      updatedByNama: 'Admin',
    },
  ];

  const summary = computeMilestoneSummary(list);
  assert.equal(summary.total, 2);
  assert.equal(summary.tercapai, 1);
  assert.equal(summary.proses, 1);
  assert.equal(summary.belum, 0);
  assert.equal(summary.rataRataPersen, 75);
});

test('sorting helpers and buildCloudflareMigrationExportPayload structure snapshot cleanly', () => {
  const notes: CatatanUmumRecord[] = [
    {
      id: 'n1',
      judul: 'Biasa Terbaru',
      kategori: 'Umum',
      isi: 'Isi 1',
      prioritas: 'normal',
      disematkan: false,
      status: 'terbuka',
      ditulisOlehUserId: 'u1',
      ditulisOlehNama: 'Tim',
      createdAtIso: '2026-01-02T00:00:00.000Z',
      updatedAtIso: '2026-01-05T00:00:00.000Z',
    },
    {
      id: 'n2',
      judul: 'Disematkan',
      kategori: 'Keputusan Manajemen',
      isi: 'Isi 2',
      prioritas: 'penting',
      disematkan: true,
      status: 'terbuka',
      ditulisOlehUserId: 'u1',
      ditulisOlehNama: 'Tim',
      createdAtIso: '2026-01-01T00:00:00.000Z',
      updatedAtIso: '2026-01-01T00:00:00.000Z',
    },
  ];

  const sortedNotes = sortNotesPinnedFirst(notes);
  assert.equal(sortedNotes[0]?.id, 'n2');

  const docs: DokumenFilingRecord[] = [
    {
      id: 'd1',
      judul: 'Lama',
      kategoriRak: 'Umum',
      nomorDokumen: '1',
      tanggalDokumen: '2026-01-01',
      divisi: 'korporat',
      ringkasan: '',
      namaFile: null,
      ukuranByte: null,
      mimeType: null,
      mediaId: null,
      urlBerkas: null,
      statusFiling: 'aktif',
      diarsipOlehNama: 'Admin',
      createdAtIso: '2026-01-01T00:00:00.000Z',
      updatedAtIso: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'd2',
      judul: 'Baru',
      kategoriRak: 'Umum',
      nomorDokumen: '2',
      tanggalDokumen: '2026-01-03',
      divisi: 'korporat',
      ringkasan: '',
      namaFile: null,
      ukuranByte: null,
      mimeType: null,
      mediaId: null,
      urlBerkas: null,
      statusFiling: 'aktif',
      diarsipOlehNama: 'Admin',
      createdAtIso: '2026-01-03T00:00:00.000Z',
      updatedAtIso: '2026-01-03T00:00:00.000Z',
    },
  ];
  assert.equal(sortDocsLatestFirst(docs)[0]?.id, 'd2');

  const finance: LeanFinanceEntry[] = [
    {
      id: 'f1',
      tanggal: '2026-01-01',
      jenis: 'pengeluaran',
      kategoriPos: 'Biaya Kantor & Digital',
      divisi: 'korporat',
      deskripsi: 'A',
      nominalRp: 1000,
      referensiDokumen: '',
      recordedByNama: 'Admin',
      createdAtIso: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'f2',
      tanggal: '2026-01-02',
      jenis: 'pemasukan',
      kategoriPos: 'Proyek / PO Klien',
      divisi: 'korporat',
      deskripsi: 'B',
      nominalRp: 2000,
      referensiDokumen: '',
      recordedByNama: 'Admin',
      createdAtIso: '2026-01-02T00:00:00.000Z',
    },
  ];
  assert.equal(sortFinanceLatestFirst(finance)[0]?.id, 'f2');

  const snapshot = buildCloudflareMigrationExportPayload({
    milestones: [],
    financeEntries: finance,
    budgetPlans: [],
    catatanUmum: sortedNotes,
    dokumenFiling: docs,
    legalChecklist: [],
  });
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.targetPlatform, 'cloudflare-d1-r2');
  assert.equal(snapshot.data.financeEntries.length, 2);
  assert.equal(snapshot.data.catatanUmum.length, 2);
  assert.equal(snapshot.data.dokumenFiling.length, 2);
});
