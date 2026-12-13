import {
  idbClear,
  idbDelete,
  idbGetAll,
  idbGetByKey,
  idbGetMeta,
  idbPut,
  idbPutMany,
  idbSetMeta,
  PORTAL_STORES,
  type LocalBinaryRecord,
} from '@/lib/storage/indexed-db';
import type {
  BlueprintLegalChecklistItem,
  BudgetPlanRow,
  CatatanUmumRecord,
  DokumenFilingRecord,
  GeoMarketingPin,
  LeanFinanceEntry,
  MilestoneChecklistItem,
  PelangganRecord,
  PrincipalRecord,
} from '@/types/blueprint';
import {
  normalizePelangganRecord,
  sortPelangganLatestFirst,
} from '@/services/pelanggan-logic';
import {
  normalizePrincipalRecord,
  sortPrincipalLatestFirst,
} from '@/services/principal-logic';

export interface SimpleBudgetSummary {
  totalAnggaranPengeluaranRp: number;
  totalTargetPemasukanRp: number;
  selisihRencanaRp: number;
}

export interface SimpleFinanceSummary {
  totalPemasukanRp: number;
  totalPengeluaranRp: number;
  saldoKasRp: number;
}

export interface MilestoneSummary {
  total: number;
  tercapai: number;
  proses: number;
  belum: number;
  rataRataPersen: number;
}

export interface CloudflareMigrationSnapshot {
  schemaVersion: 1;
  exportedAtIso: string;
  targetPlatform: 'cloudflare-d1-r2';
  data: {
    milestones: MilestoneChecklistItem[];
    financeEntries: LeanFinanceEntry[];
    budgetPlans: BudgetPlanRow[];
    catatanUmum: CatatanUmumRecord[];
    dokumenFiling: DokumenFilingRecord[];
    legalChecklist: BlueprintLegalChecklistItem[];
    pelanggan?: PelangganRecord[];
    geomarketingPins?: GeoMarketingPin[];
    principals?: PrincipalRecord[];
  };
}

export function resolveBudgetAmountRp(row: BudgetPlanRow): number {
  if (typeof row.anggaranRp === 'number' && Number.isFinite(row.anggaranRp)) {
    return Math.max(0, Math.round(row.anggaranRp));
  }
  return Math.max(
    0,
    Math.round((row.bulan1Rp || 0) + (row.bulan2Rp || 0) + (row.bulan3Rp || 0)),
  );
}

export function computeBudgetSummary(
  rows: readonly BudgetPlanRow[],
): SimpleBudgetSummary {
  let totalAnggaranPengeluaranRp = 0;
  let totalTargetPemasukanRp = 0;

  for (const row of rows) {
    const amount = resolveBudgetAmountRp(row);
    if (row.tipe === 'target_omzet') {
      totalTargetPemasukanRp += amount;
    } else {
      totalAnggaranPengeluaranRp += amount;
    }
  }

  return {
    totalAnggaranPengeluaranRp,
    totalTargetPemasukanRp,
    selisihRencanaRp: totalTargetPemasukanRp - totalAnggaranPengeluaranRp,
  };
}

export function computeFinanceSummary(
  entries: readonly LeanFinanceEntry[],
): SimpleFinanceSummary {
  let totalPemasukanRp = 0;
  let totalPengeluaranRp = 0;

  for (const item of entries) {
    const nominal = Math.max(0, Math.round(item.nominalRp || 0));
    if (item.jenis === 'pemasukan') {
      totalPemasukanRp += nominal;
    } else {
      totalPengeluaranRp += nominal;
    }
  }

  return {
    totalPemasukanRp,
    totalPengeluaranRp,
    saldoKasRp: totalPemasukanRp - totalPengeluaranRp,
  };
}

export function computeMilestoneSummary(
  items: readonly MilestoneChecklistItem[],
): MilestoneSummary {
  const total = items.length;
  const tercapai = items.filter((m) => m.status === 'tercapai').length;
  const proses = items.filter((m) => m.status === 'proses').length;
  const belum = items.filter((m) => m.status === 'belum').length;
  const rataRataPersen =
    total > 0
      ? Math.round(items.reduce((sum, m) => sum + m.progresPersen, 0) / total)
      : 0;

  return { total, tercapai, proses, belum, rataRataPersen };
}

export function sortNotesPinnedFirst(
  items: readonly CatatanUmumRecord[],
): CatatanUmumRecord[] {
  return [...items].sort((a, b) => {
    if (a.disematkan !== b.disematkan) return a.disematkan ? -1 : 1;
    return b.updatedAtIso.localeCompare(a.updatedAtIso);
  });
}

export function sortFinanceLatestFirst(
  items: readonly LeanFinanceEntry[],
): LeanFinanceEntry[] {
  return [...items].sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
}

export function sortDocsLatestFirst(
  items: readonly DokumenFilingRecord[],
): DokumenFilingRecord[] {
  return [...items].sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
}

export function createSimpleBudgetPlanItem(input: {
  id?: string;
  tipe: 'biaya' | 'target_omzet';
  pos: string;
  anggaranRp: number;
  keterangan?: string;
  custom?: boolean;
}): { ok: true; row: BudgetPlanRow } | { ok: false; message: string } {
  const cleanPos = input.pos.trim();
  if (cleanPos.length < 2) {
    return {
      ok: false,
      message: 'Nama rencana wajib diisi minimal 2 karakter.',
    };
  }

  const safeAmount = Math.max(0, Math.round(Number(input.anggaranRp) || 0));
  if (!Number.isFinite(safeAmount) || safeAmount < 0) {
    return {
      ok: false,
      message: 'Nominal anggaran tidak valid.',
    };
  }

  const id =
    input.id?.trim() ||
    `bud_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`;

  const row: BudgetPlanRow = {
    id,
    pos: cleanPos,
    tipe: input.tipe === 'target_omzet' ? 'target_omzet' : 'biaya',
    keterangan: input.keterangan?.trim() ?? '',
    anggaranRp: safeAmount,
    bulan1Rp: safeAmount,
    bulan2Rp: 0,
    bulan3Rp: 0,
    custom: input.custom ?? true,
    updatedAtIso: new Date().toISOString(),
  };

  return { ok: true, row };
}

export function createSimpleFinanceEntry(input: {
  id?: string;
  jenis: 'pemasukan' | 'pengeluaran';
  deskripsi: string;
  nominalRp: number;
  recordedByNama: string;
  tanggal?: string;
  createdAtIso?: string;
}): { ok: true; entry: LeanFinanceEntry } | { ok: false; message: string } {
  const cleanDeskripsi = input.deskripsi.trim();
  if (cleanDeskripsi.length < 2) {
    return {
      ok: false,
      message: 'Keterangan transaksi wajib diisi minimal 2 karakter.',
    };
  }

  const nominal = Math.round(Number(input.nominalRp) || 0);
  if (!Number.isFinite(nominal) || nominal <= 0) {
    return {
      ok: false,
      message: 'Nominal transaksi harus lebih dari Rp 0.',
    };
  }

  const nowIso = new Date().toISOString();
  const id =
    input.id?.trim() ||
    `fin_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`;

  const entry: LeanFinanceEntry = {
    id,
    tanggal: input.tanggal?.trim() || nowIso.slice(0, 10),
    jenis: input.jenis === 'pemasukan' ? 'pemasukan' : 'pengeluaran',
    kategoriPos:
      input.jenis === 'pemasukan' ? 'Proyek / PO Klien' : 'Biaya Kantor & Digital',
    divisi: 'korporat',
    deskripsi: cleanDeskripsi,
    nominalRp: nominal,
    referensiDokumen: '',
    recordedByNama: input.recordedByNama || 'Tim Internal',
    createdAtIso: input.createdAtIso ?? nowIso,
  };

  return { ok: true, entry };
}

// ==========================================
// OPERASI INDEXEDDB PER MODUL
// ==========================================

export async function loadOrSeedMilestones(
  fallbackSeed: readonly MilestoneChecklistItem[],
): Promise<MilestoneChecklistItem[]> {
  const seeded = await idbGetMeta<boolean>('seeded_milestones_v1');
  const existing = await idbGetAll<MilestoneChecklistItem>(
    PORTAL_STORES.milestones,
  );

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    await idbPutMany(PORTAL_STORES.milestones, fallbackSeed);
    await idbSetMeta('seeded_milestones_v1', true);
    return fallbackSeed.map((m) => ({ ...m }));
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_milestones_v1', true);
  }
  return existing;
}

export async function saveLocalMilestone(
  item: MilestoneChecklistItem,
): Promise<void> {
  await idbPut(PORTAL_STORES.milestones, item);
  await idbSetMeta('seeded_milestones_v1', true);
}

export async function deleteLocalMilestone(id: string): Promise<void> {
  await idbDelete(PORTAL_STORES.milestones, id);
}

export async function loadOrSeedBudgetPlans(
  fallbackSeed: readonly BudgetPlanRow[],
): Promise<BudgetPlanRow[]> {
  const seeded = await idbGetMeta<boolean>('seeded_budget_v1');
  const existing = await idbGetAll<BudgetPlanRow>(PORTAL_STORES.budgetPlans);

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    const normalized = fallbackSeed.map((row) => ({
      ...row,
      anggaranRp: resolveBudgetAmountRp(row),
      custom: true,
    }));
    await idbPutMany(PORTAL_STORES.budgetPlans, normalized);
    await idbSetMeta('seeded_budget_v1', true);
    return normalized;
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_budget_v1', true);
  }
  return existing.map((row) => ({
    ...row,
    anggaranRp: resolveBudgetAmountRp(row),
  }));
}

export async function saveLocalBudgetPlan(row: BudgetPlanRow): Promise<void> {
  await idbPut(PORTAL_STORES.budgetPlans, row);
  await idbSetMeta('seeded_budget_v1', true);
}

export async function deleteLocalBudgetPlan(id: string): Promise<void> {
  await idbDelete(PORTAL_STORES.budgetPlans, id);
}

export async function loadOrSeedFinanceEntries(
  fallbackSeed: readonly LeanFinanceEntry[],
): Promise<LeanFinanceEntry[]> {
  const seeded = await idbGetMeta<boolean>('seeded_finance_v1');
  const existing = await idbGetAll<LeanFinanceEntry>(
    PORTAL_STORES.financeEntries,
  );

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    await idbPutMany(PORTAL_STORES.financeEntries, fallbackSeed);
    await idbSetMeta('seeded_finance_v1', true);
    return sortFinanceLatestFirst(fallbackSeed);
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_finance_v1', true);
  }
  return sortFinanceLatestFirst(existing);
}

export async function saveLocalFinanceEntry(
  entry: LeanFinanceEntry,
): Promise<void> {
  await idbPut(PORTAL_STORES.financeEntries, entry);
  await idbSetMeta('seeded_finance_v1', true);
}

export async function deleteLocalFinanceEntry(id: string): Promise<void> {
  await idbDelete(PORTAL_STORES.financeEntries, id);
}

export async function loadOrSeedNotes(
  fallbackSeed: readonly CatatanUmumRecord[],
): Promise<CatatanUmumRecord[]> {
  const seeded = await idbGetMeta<boolean>('seeded_notes_v1');
  const existing = await idbGetAll<CatatanUmumRecord>(PORTAL_STORES.catatanUmum);

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    await idbPutMany(PORTAL_STORES.catatanUmum, fallbackSeed);
    await idbSetMeta('seeded_notes_v1', true);
    return sortNotesPinnedFirst(fallbackSeed);
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_notes_v1', true);
  }
  return sortNotesPinnedFirst(existing);
}

export async function saveLocalNote(note: CatatanUmumRecord): Promise<void> {
  await idbPut(PORTAL_STORES.catatanUmum, note);
  await idbSetMeta('seeded_notes_v1', true);
}

export async function deleteLocalNote(id: string): Promise<void> {
  await idbDelete(PORTAL_STORES.catatanUmum, id);
}

export async function loadOrSeedFilingDocs(
  fallbackSeed: readonly DokumenFilingRecord[],
): Promise<DokumenFilingRecord[]> {
  const seeded = await idbGetMeta<boolean>('seeded_filing_v1');
  const existing = await idbGetAll<DokumenFilingRecord>(
    PORTAL_STORES.dokumenFiling,
  );

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    await idbPutMany(PORTAL_STORES.dokumenFiling, fallbackSeed);
    await idbSetMeta('seeded_filing_v1', true);
    return sortDocsLatestFirst(fallbackSeed);
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_filing_v1', true);
  }
  return sortDocsLatestFirst(existing);
}

export async function saveLocalFilingDoc(
  doc: DokumenFilingRecord,
  binaryFile?: { fileName: string; mimeType: string; buffer: ArrayBuffer },
): Promise<void> {
  if (binaryFile && doc.mediaId) {
    const binRecord: LocalBinaryRecord = {
      id: doc.mediaId,
      fileName: binaryFile.fileName,
      mimeType: binaryFile.mimeType,
      sizeBytes: binaryFile.buffer.byteLength,
      buffer: binaryFile.buffer,
      createdAtIso: new Date().toISOString(),
    };
    await idbPut(PORTAL_STORES.dokumenBinaries, binRecord);
  }
  await idbPut(PORTAL_STORES.dokumenFiling, doc);
  await idbSetMeta('seeded_filing_v1', true);
}

export async function deleteLocalFilingDoc(
  doc: DokumenFilingRecord,
): Promise<void> {
  await idbDelete(PORTAL_STORES.dokumenFiling, doc.id);
  if (doc.mediaId) {
    await idbDelete(PORTAL_STORES.dokumenBinaries, doc.mediaId);
  }
}

export async function getLocalFilingBinaryRecord(
  mediaId: string,
): Promise<LocalBinaryRecord | null> {
  return idbGetByKey<LocalBinaryRecord>(PORTAL_STORES.dokumenBinaries, mediaId);
}

export async function loadOrSeedLegalChecklist(
  fallbackSeed: readonly BlueprintLegalChecklistItem[],
): Promise<BlueprintLegalChecklistItem[]> {
  const seeded = await idbGetMeta<boolean>('seeded_legal_v1');
  const existing = await idbGetAll<BlueprintLegalChecklistItem>(
    PORTAL_STORES.legalChecklist,
  );

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    await idbPutMany(PORTAL_STORES.legalChecklist, fallbackSeed);
    await idbSetMeta('seeded_legal_v1', true);
    return fallbackSeed.map((x) => ({ ...x }));
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_legal_v1', true);
  }
  return existing;
}

export async function saveLocalLegalChecklistItem(
  item: BlueprintLegalChecklistItem,
): Promise<void> {
  await idbPut(PORTAL_STORES.legalChecklist, item);
  await idbSetMeta('seeded_legal_v1', true);
}

export async function loadOrSeedPelanggan(
  fallbackSeed: readonly PelangganRecord[],
): Promise<PelangganRecord[]> {
  const seeded = await idbGetMeta<boolean>('seeded_pelanggan_v1');
  const existing = await idbGetAll<PelangganRecord>(PORTAL_STORES.pelanggan);

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    const normalizedSeed = fallbackSeed.map(normalizePelangganRecord);
    await idbPutMany(PORTAL_STORES.pelanggan, normalizedSeed);
    await idbSetMeta('seeded_pelanggan_v1', true);
    return sortPelangganLatestFirst(normalizedSeed);
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_pelanggan_v1', true);
  }
  return sortPelangganLatestFirst(existing.map(normalizePelangganRecord));
}

export async function saveLocalPelanggan(
  record: PelangganRecord,
): Promise<void> {
  await idbPut(PORTAL_STORES.pelanggan, record);
  await idbSetMeta('seeded_pelanggan_v1', true);
}

export async function deleteLocalPelanggan(id: string): Promise<void> {
  await idbDelete(PORTAL_STORES.pelanggan, id);
}

export async function loadOrSeedGeoMarketingPins(
  fallbackSeed: readonly GeoMarketingPin[],
): Promise<GeoMarketingPin[]> {
  const seeded = await idbGetMeta<boolean>('seeded_geomarketing_v1');
  const existing = await idbGetAll<GeoMarketingPin>(
    PORTAL_STORES.geomarketingPins,
  );

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    await idbPutMany(PORTAL_STORES.geomarketingPins, fallbackSeed);
    await idbSetMeta('seeded_geomarketing_v1', true);
    return [...fallbackSeed].sort((a, b) =>
      b.updatedAtIso.localeCompare(a.updatedAtIso),
    );
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_geomarketing_v1', true);
  }
  return [...existing].sort((a, b) =>
    b.updatedAtIso.localeCompare(a.updatedAtIso),
  );
}

export async function saveLocalGeoMarketingPin(
  pin: GeoMarketingPin,
): Promise<void> {
  await idbPut(PORTAL_STORES.geomarketingPins, pin);
  await idbSetMeta('seeded_geomarketing_v1', true);
}

export async function deleteLocalGeoMarketingPin(id: string): Promise<void> {
  await idbDelete(PORTAL_STORES.geomarketingPins, id);
}

export async function loadOrSeedPrincipals(
  fallbackSeed: readonly PrincipalRecord[],
): Promise<PrincipalRecord[]> {
  const seeded = await idbGetMeta<boolean>('seeded_principals_v1');
  const existing = await idbGetAll<PrincipalRecord>(PORTAL_STORES.principals);

  if (!seeded && existing.length === 0 && fallbackSeed.length > 0) {
    const normalizedSeed = fallbackSeed.map(normalizePrincipalRecord);
    await idbPutMany(PORTAL_STORES.principals, normalizedSeed);
    await idbSetMeta('seeded_principals_v1', true);
    return sortPrincipalLatestFirst(normalizedSeed);
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_principals_v1', true);
  }
  return sortPrincipalLatestFirst(existing.map(normalizePrincipalRecord));
}

export async function saveLocalPrincipal(
  record: PrincipalRecord,
): Promise<void> {
  await idbPut(PORTAL_STORES.principals, normalizePrincipalRecord(record));
  await idbSetMeta('seeded_principals_v1', true);
}

export async function deleteLocalPrincipal(id: string): Promise<void> {
  await idbDelete(PORTAL_STORES.principals, id);
}

export function buildCloudflareMigrationExportPayload(data: {
  milestones: MilestoneChecklistItem[];
  financeEntries: LeanFinanceEntry[];
  budgetPlans: BudgetPlanRow[];
  catatanUmum: CatatanUmumRecord[];
  dokumenFiling: DokumenFilingRecord[];
  legalChecklist: BlueprintLegalChecklistItem[];
  pelanggan?: PelangganRecord[];
  geomarketingPins?: GeoMarketingPin[];
  principals?: PrincipalRecord[];
}): CloudflareMigrationSnapshot {
  return {
    schemaVersion: 1,
    exportedAtIso: new Date().toISOString(),
    targetPlatform: 'cloudflare-d1-r2',
    data,
  };
}

export async function exportAllLocalPortalDataForMigration(): Promise<CloudflareMigrationSnapshot> {
  const [
    milestones,
    financeEntries,
    budgetPlans,
    catatanUmum,
    dokumenFiling,
    legalChecklist,
    pelanggan,
    geomarketingPins,
    principals,
  ] = await Promise.all([
    idbGetAll<MilestoneChecklistItem>(PORTAL_STORES.milestones),
    idbGetAll<LeanFinanceEntry>(PORTAL_STORES.financeEntries),
    idbGetAll<BudgetPlanRow>(PORTAL_STORES.budgetPlans),
    idbGetAll<CatatanUmumRecord>(PORTAL_STORES.catatanUmum),
    idbGetAll<DokumenFilingRecord>(PORTAL_STORES.dokumenFiling),
    idbGetAll<BlueprintLegalChecklistItem>(PORTAL_STORES.legalChecklist),
    idbGetAll<PelangganRecord>(PORTAL_STORES.pelanggan),
    idbGetAll<GeoMarketingPin>(PORTAL_STORES.geomarketingPins),
    idbGetAll<PrincipalRecord>(PORTAL_STORES.principals),
  ]);

  return buildCloudflareMigrationExportPayload({
    milestones,
    financeEntries,
    budgetPlans,
    catatanUmum,
    dokumenFiling,
    legalChecklist,
    pelanggan,
    geomarketingPins,
    principals,
  });
}

export async function importLocalPortalDataSnapshot(
  snapshot: CloudflareMigrationSnapshot,
): Promise<boolean> {
  if (!snapshot?.data) return false;
  await Promise.all([
    idbClear(PORTAL_STORES.milestones),
    idbClear(PORTAL_STORES.financeEntries),
    idbClear(PORTAL_STORES.budgetPlans),
    idbClear(PORTAL_STORES.catatanUmum),
    idbClear(PORTAL_STORES.dokumenFiling),
    idbClear(PORTAL_STORES.legalChecklist),
    idbClear(PORTAL_STORES.pelanggan),
    idbClear(PORTAL_STORES.geomarketingPins),
    idbClear(PORTAL_STORES.principals),
  ]);
  await Promise.all([
    idbPutMany(PORTAL_STORES.milestones, snapshot.data.milestones ?? []),
    idbPutMany(PORTAL_STORES.financeEntries, snapshot.data.financeEntries ?? []),
    idbPutMany(PORTAL_STORES.budgetPlans, snapshot.data.budgetPlans ?? []),
    idbPutMany(PORTAL_STORES.catatanUmum, snapshot.data.catatanUmum ?? []),
    idbPutMany(PORTAL_STORES.dokumenFiling, snapshot.data.dokumenFiling ?? []),
    idbPutMany(PORTAL_STORES.legalChecklist, snapshot.data.legalChecklist ?? []),
    idbPutMany(PORTAL_STORES.pelanggan, snapshot.data.pelanggan ?? []),
    idbPutMany(
      PORTAL_STORES.geomarketingPins,
      snapshot.data.geomarketingPins ?? [],
    ),
    idbPutMany(PORTAL_STORES.principals, snapshot.data.principals ?? []),
    idbSetMeta('seeded_milestones_v1', true),
    idbSetMeta('seeded_finance_v1', true),
    idbSetMeta('seeded_budget_v1', true),
    idbSetMeta('seeded_notes_v1', true),
    idbSetMeta('seeded_filing_v1', true),
    idbSetMeta('seeded_legal_v1', true),
    idbSetMeta('seeded_pelanggan_v1', true),
    idbSetMeta('seeded_geomarketing_v1', true),
    idbSetMeta('seeded_principals_v1', true),
  ]);
  return true;
}
