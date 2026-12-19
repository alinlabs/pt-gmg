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
  MilestoneHistoryEntry,
  PelangganRecord,
  PrincipalRecord,
} from '@/types/blueprint';
import {
  enrichPelangganWithSeedBenchmarks,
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
  totalRencanaRp: number;
  totalPengeluaranRp: number;
  totalPemasukanRp: number;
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

export interface RencanaRealisasiSummary {
  rencanaId: string;
  anggaranAwalRp: number;
  totalRealisasiRp: number;
  sisaRp: number;
  items: LeanFinanceEntry[];
}

export function sanitizeSafeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function computeRencanaRealisasiMap(
  entries: readonly LeanFinanceEntry[],
): Record<string, RencanaRealisasiSummary> {
  const map: Record<string, RencanaRealisasiSummary> = {};

  for (const item of entries) {
    if (item.jenis === 'rencana') {
      const anggaranAwalRp = Math.max(0, Math.round(item.nominalRp || 0));
      map[item.id] = {
        rencanaId: item.id,
        anggaranAwalRp,
        totalRealisasiRp: 0,
        sisaRp: anggaranAwalRp,
        items: [],
      };
    }
  }

  for (const item of entries) {
    if (item.jenis === 'pengeluaran' && item.rencanaId) {
      const bucket = map[item.rencanaId];
      if (!bucket) continue;
      const nominal = Math.max(0, Math.round(item.nominalRp || 0));
      bucket.totalRealisasiRp += nominal;
      bucket.items.push(item);
      bucket.sisaRp = Math.max(0, bucket.anggaranAwalRp - bucket.totalRealisasiRp);
    }
  }

  for (const key of Object.keys(map)) {
    map[key]?.items.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  }

  return map;
}

export function computeFinanceSummary(
  entries: readonly LeanFinanceEntry[],
): SimpleFinanceSummary {
  const rencanaMap = computeRencanaRealisasiMap(entries);
  let totalRencanaRp = 0;
  let totalPengeluaranRp = 0;
  let totalPemasukanRp = 0;

  for (const item of entries) {
    const nominal = Math.max(0, Math.round(item.nominalRp || 0));
    if (item.jenis === 'rencana') {
      totalRencanaRp += rencanaMap[item.id]?.sisaRp ?? nominal;
    } else if (item.jenis === 'pemasukan') {
      totalPemasukanRp += nominal;
    } else {
      totalPengeluaranRp += nominal;
    }
  }

  return {
    totalRencanaRp,
    totalPengeluaranRp,
    totalPemasukanRp,
  };
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const BULAN_PENDEK_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function clampMilestoneProgress(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function deriveMilestoneStatusFromProgress(
  progresPersen: unknown,
): MilestoneChecklistItem['status'] {
  const progress = clampMilestoneProgress(progresPersen);
  if (progress === 100) return 'tercapai';
  if (progress > 0) return 'proses';
  return 'belum';
}

export function computeMilestoneProgressDelta(
  currentProgresPersen: unknown,
  previousProgresPersen?: unknown,
): number {
  const current = clampMilestoneProgress(currentProgresPersen);
  const previous =
    previousProgresPersen === undefined || previousProgresPersen === null
      ? 0
      : clampMilestoneProgress(previousProgresPersen);
  return current - previous;
}

export function formatMilestoneProgressDelta(
  currentProgresPersen: unknown,
  previousProgresPersen?: unknown,
): string {
  const delta = computeMilestoneProgressDelta(
    currentProgresPersen,
    previousProgresPersen,
  );
  if (delta > 0) return `+${delta}%`;
  return `${delta}%`;
}

const LEGACY_DEADLINE_TO_ISO: Record<string, string> = {
  'Minggu 1–2': '2027-01-01',
  'Minggu 1-2': '2027-01-01',
  'Minggu 2': '2027-01-15',
  'Pra Re-Launch': '2026-12-20',
  'Bulan 1 (Jan 2027)': '2027-01-31',
  'Bulan 2 (Feb 2027)': '2027-02-28',
  'Bulan 3 (Mar 2027)': '2027-03-31',
};

function resolveMilestoneDeadlineIso(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const direct = toIsoDateInputValue(trimmed);
  if (direct) return direct;
  return LEGACY_DEADLINE_TO_ISO[trimmed] ?? '';
}

export function normalizeMilestoneItem(
  item: MilestoneChecklistItem,
): MilestoneChecklistItem {
  const progresPersen = clampMilestoneProgress(item.progresPersen);
  const rawHistory = Array.isArray(item.riwayat) ? item.riwayat : [];
  const riwayat: MilestoneHistoryEntry[] = [...rawHistory]
    .map((entry) => {
      const entryProgress = clampMilestoneProgress(entry.progresPersen);
      return {
        ...entry,
        progresPersen: entryProgress,
        status: deriveMilestoneStatusFromProgress(entryProgress),
        catatanPencapaian: (entry.catatanPencapaian ?? '').trim(),
      };
    })
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

  const normalizedDeadline = resolveMilestoneDeadlineIso(item.targetWaktu);

  return {
    ...item,
    targetWaktu: normalizedDeadline || item.targetWaktu,
    progresPersen,
    status: deriveMilestoneStatusFromProgress(progresPersen),
    riwayat,
  };
}

export function hasMilestoneBeenUpdated(
  item: MilestoneChecklistItem,
): boolean {
  if (item.hasBeenUpdated) return true;
  if ((item.riwayat?.length ?? 0) > 0) return true;
  if (
    item.createdAtIso &&
    item.updatedAtIso &&
    item.updatedAtIso !== item.createdAtIso
  ) {
    return true;
  }
  return false;
}

export function appendMilestoneProgressUpdate(
  item: MilestoneChecklistItem,
  input: {
    progresPersen: number;
    catatanPencapaian: string;
    olehNama: string;
    nowIso?: string;
  },
): MilestoneChecklistItem {
  const normalizedPrev = normalizeMilestoneItem(item);
  const nextProgres = clampMilestoneProgress(input.progresPersen);
  const nextStatus = deriveMilestoneStatusFromProgress(nextProgres);
  const cleanCatatan = input.catatanPencapaian.trim();
  const createdAtIso = input.nowIso ?? new Date().toISOString();

  const historyEntry: MilestoneHistoryEntry = {
    id: `msh_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`,
    progresPersen: nextProgres,
    previousProgresPersen: normalizedPrev.progresPersen,
    status: nextStatus,
    previousStatus: normalizedPrev.status,
    catatanPencapaian: cleanCatatan,
    olehNama: input.olehNama.trim() || 'Tim Internal',
    createdAtIso,
  };

  return {
    ...normalizedPrev,
    progresPersen: nextProgres,
    status: nextStatus,
    buktiPencapaian: cleanCatatan || normalizedPrev.buktiPencapaian,
    riwayat: [historyEntry, ...(normalizedPrev.riwayat ?? [])],
    createdAtIso: normalizedPrev.createdAtIso ?? normalizedPrev.updatedAtIso,
    hasBeenUpdated: true,
    updatedAtIso: createdAtIso,
    updatedByNama: historyEntry.olehNama,
  };
}

export function toIsoDateInputValue(value: string): string {
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return '';
  const [yStr, mStr, dStr] = trimmed.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return '';
  }
  return trimmed;
}

export function formatMilestoneDate(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '-';

  const directIso = toIsoDateInputValue(trimmed);
  if (directIso) {
    const [yStr, mStr, dStr] = directIso.split('-');
    const monthLabel = BULAN_PENDEK_ID[Number(mStr) - 1] ?? mStr;
    return `${String(Number(dStr)).padStart(2, '0')} ${monthLabel} ${yStr}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return '-';
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(parsed);

  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? '0');
  const day = parts.find((p) => p.type === 'day')?.value ?? '';
  if (!year || month < 1 || month > 12 || !day) return '-';
  const monthLabel = BULAN_PENDEK_ID[month - 1] ?? String(month).padStart(2, '0');
  return `${day.padStart(2, '0')} ${monthLabel} ${year}`;
}

export function formatMilestoneDeadline(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '-';
  const iso = resolveMilestoneDeadlineIso(trimmed);
  if (!iso) return trimmed;
  return formatMilestoneDate(iso);
}

export function computeMilestoneSummary(
  items: readonly MilestoneChecklistItem[],
): MilestoneSummary {
  const total = items.length;
  let tercapai = 0;
  let proses = 0;
  let belum = 0;
  let sumProgress = 0;

  for (const item of items) {
    const progress = clampMilestoneProgress(item.progresPersen);
    sumProgress += progress;
    const status = deriveMilestoneStatusFromProgress(progress);
    if (status === 'tercapai') tercapai += 1;
    else if (status === 'proses') proses += 1;
    else belum += 1;
  }

  const rataRataPersen = total > 0 ? Math.round(sumProgress / total) : 0;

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

export const FINANCE_CATEGORY_OPTIONS: readonly {
  value: string;
  label: string;
}[] = [] as const;

export function getDefaultFinanceCategory(
  _jenis: LeanFinanceEntry['jenis'],
): string {
  return '';
}

export function sanitizeFinanceCategoryName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function extractUniqueFinanceCategories(
  entries: readonly LeanFinanceEntry[],
  savedCategories: readonly string[] = [],
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of [
    ...savedCategories,
    ...entries.map((entry) => entry.kategoriPos),
  ]) {
    const clean = sanitizeFinanceCategoryName(raw);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }

  return out.sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
}

export function filterFinanceEntries(
  entries: readonly LeanFinanceEntry[],
  filters: {
    jenis?: string;
    kategori?: string;
    search?: string;
  },
): LeanFinanceEntry[] {
  const jenisFilter = filters.jenis ?? 'semua';
  const kategoriFilter = filters.kategori ?? 'semua';
  const q = (filters.search ?? '').trim().toLowerCase();

  return entries.filter((item) => {
    if (jenisFilter !== 'semua' && item.jenis !== jenisFilter) return false;
    if (kategoriFilter !== 'semua' && item.kategoriPos !== kategoriFilter) {
      return false;
    }
    if (q) {
      return (
        item.deskripsi.toLowerCase().includes(q) ||
        item.kategoriPos.toLowerCase().includes(q) ||
        item.tanggal.toLowerCase().includes(q) ||
        item.recordedByNama.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export function createSimpleFinanceEntry(input: {
  id?: string;
  jenis: 'rencana' | 'pemasukan' | 'pengeluaran';
  kategoriPos?: LeanFinanceEntry['kategoriPos'];
  deskripsi: string;
  nominalRp: number;
  recordedByNama: string;
  tanggal?: string;
  createdAtIso?: string;
  rencanaId?: string;
  buktiUrl?: string;
  buktiFileName?: string;
  buktiFileId?: string;
}): { ok: true; entry: LeanFinanceEntry } | { ok: false; message: string } {
  const cleanDeskripsi = input.deskripsi.trim();
  if (cleanDeskripsi.length < 2) {
    return {
      ok: false,
      message: 'Keterangan catatan keuangan wajib diisi minimal 2 karakter.',
    };
  }

  const nominal = Math.round(Number(input.nominalRp) || 0);
  if (!Number.isFinite(nominal) || nominal <= 0) {
    return {
      ok: false,
      message: 'Nominal harus lebih dari Rp 0.',
    };
  }

  const normalizedJenis: LeanFinanceEntry['jenis'] =
    input.jenis === 'pemasukan'
      ? 'pemasukan'
      : input.jenis === 'rencana'
        ? 'rencana'
        : 'pengeluaran';

  const resolvedKategori = sanitizeFinanceCategoryName(input.kategoriPos);

  const rawBuktiUrl = (input.buktiUrl ?? '').trim();
  let safeBuktiUrl = '';
  if (
    (normalizedJenis === 'pengeluaran' || normalizedJenis === 'pemasukan') &&
    rawBuktiUrl
  ) {
    safeBuktiUrl = sanitizeSafeImageUrl(rawBuktiUrl);
    if (!safeBuktiUrl) {
      return {
        ok: false,
        message: 'URL bukti transaksi harus menggunakan protokol http:// atau https:// yang valid.',
      };
    }
  }

  const cleanRencanaId =
    normalizedJenis === 'pengeluaran' ? (input.rencanaId ?? '').trim() : '';

  const nowIso = new Date().toISOString();
  const id =
    input.id?.trim() ||
    `fin_${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`}`;

  const entry: LeanFinanceEntry = {
    id,
    tanggal: input.tanggal?.trim() || nowIso.slice(0, 10),
    jenis: normalizedJenis,
    kategoriPos: resolvedKategori,
    divisi: 'korporat',
    deskripsi: cleanDeskripsi,
    nominalRp: nominal,
    referensiDokumen: '',
    ...(cleanRencanaId ? { rencanaId: cleanRencanaId } : {}),
    ...(safeBuktiUrl
      ? {
          buktiUrl: safeBuktiUrl,
          buktiFileName: (input.buktiFileName ?? '').trim() || undefined,
          buktiFileId: (input.buktiFileId ?? '').trim() || undefined,
        }
      : {}),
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
    const normalizedSeed = fallbackSeed.map(normalizeMilestoneItem);
    await idbPutMany(PORTAL_STORES.milestones, normalizedSeed);
    await idbSetMeta('seeded_milestones_v1', true);
    return normalizedSeed;
  }

  if (!seeded && existing.length > 0) {
    await idbSetMeta('seeded_milestones_v1', true);
  }
  return existing.map(normalizeMilestoneItem);
}

export async function saveLocalMilestone(
  item: MilestoneChecklistItem,
): Promise<void> {
  await idbPut(PORTAL_STORES.milestones, normalizeMilestoneItem(item));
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

const META_FINANCE_CATEGORIES = 'finance_categories_v1';

export async function loadSavedFinanceCategories(): Promise<string[]> {
  const stored = await idbGetMeta<unknown>(META_FINANCE_CATEGORIES);
  if (!Array.isArray(stored)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of stored) {
    const clean = sanitizeFinanceCategoryName(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export async function rememberFinanceCategory(
  rawCategory: string,
): Promise<string[]> {
  const clean = sanitizeFinanceCategoryName(rawCategory);
  const current = await loadSavedFinanceCategories();
  if (!clean) return current;
  if (current.some((item) => item.toLowerCase() === clean.toLowerCase())) {
    return current;
  }
  const next = [...current, clean];
  await idbSetMeta(META_FINANCE_CATEGORIES, next);
  return next;
}

export async function saveLocalFinanceEntry(
  entry: LeanFinanceEntry,
): Promise<void> {
  await idbPut(PORTAL_STORES.financeEntries, entry);
  await idbSetMeta('seeded_finance_v1', true);
  if (sanitizeFinanceCategoryName(entry.kategoriPos)) {
    await rememberFinanceCategory(entry.kategoriPos);
  }
}

export async function deleteLocalFinanceEntry(id: string): Promise<void> {
  await idbDelete(PORTAL_STORES.financeEntries, id);
}

export async function saveLocalNoteImageBinary(
  mediaId: string,
  payload: { fileName: string; mimeType: string; buffer: ArrayBuffer },
): Promise<boolean> {
  const binRecord: LocalBinaryRecord = {
    id: mediaId,
    fileName: payload.fileName,
    mimeType: payload.mimeType,
    sizeBytes: payload.buffer.byteLength,
    buffer: payload.buffer,
    createdAtIso: new Date().toISOString(),
  };
  return idbPut(PORTAL_STORES.dokumenBinaries, binRecord);
}

export async function getLocalNoteImageBinary(
  mediaId: string,
): Promise<LocalBinaryRecord | null> {
  return idbGetByKey<LocalBinaryRecord>(PORTAL_STORES.dokumenBinaries, mediaId);
}

export async function deleteLocalNoteImageBinary(
  mediaId: string,
): Promise<boolean> {
  return idbDelete(PORTAL_STORES.dokumenBinaries, mediaId);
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
  const existing = await idbGetByKey<CatatanUmumRecord>(
    PORTAL_STORES.catatanUmum,
    id,
  );
  if (existing?.gambar?.length) {
    await Promise.all(
      existing.gambar
        .map((img) => img.mediaId)
        .filter((mediaId): mediaId is string => Boolean(mediaId))
        .map((mediaId) => idbDelete(PORTAL_STORES.dokumenBinaries, mediaId)),
    );
  }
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

export interface CachedGdriveRemoteRaks {
  synced: boolean;
  folders: string[];
  hasRootFiles?: boolean;
  rootFolderName?: string;
  updatedAtIso?: string;
}

const META_GDRIVE_CUSTOM_RAKS = 'gdrive_custom_raks_v1';
const META_GDRIVE_REMOTE_RAKS = 'gdrive_remote_raks_v1';

function normalizeStoredFolderNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item
      .replace(/[\\/:*?"<>|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export async function loadSavedGdriveCustomRaks(): Promise<string[]> {
  const stored = await idbGetMeta<unknown>(META_GDRIVE_CUSTOM_RAKS);
  return normalizeStoredFolderNames(stored);
}

export async function rememberGdriveCustomRak(rak: string): Promise<string[]> {
  const clean = rak
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  const current = await loadSavedGdriveCustomRaks();
  if (!clean) return current;
  if (current.some((item) => item.toLowerCase() === clean.toLowerCase())) {
    return current;
  }
  const next = [...current, clean];
  await idbSetMeta(META_GDRIVE_CUSTOM_RAKS, next);
  return next;
}

export async function loadCachedGdriveRemoteRaks(): Promise<CachedGdriveRemoteRaks> {
  const stored = await idbGetMeta<Partial<CachedGdriveRemoteRaks>>(
    META_GDRIVE_REMOTE_RAKS,
  );
  if (!stored || !stored.synced) {
    return { synced: false, folders: [] };
  }
  return {
    synced: true,
    folders: normalizeStoredFolderNames(stored.folders),
    hasRootFiles: Boolean(stored.hasRootFiles),
    rootFolderName:
      typeof stored.rootFolderName === 'string'
        ? stored.rootFolderName
        : undefined,
    updatedAtIso:
      typeof stored.updatedAtIso === 'string' ? stored.updatedAtIso : undefined,
  };
}

export async function saveCachedGdriveRemoteRaks(data: {
  folders: readonly string[];
  hasRootFiles?: boolean;
  rootFolderName?: string;
}): Promise<CachedGdriveRemoteRaks> {
  const payload: CachedGdriveRemoteRaks = {
    synced: true,
    folders: normalizeStoredFolderNames(data.folders),
    hasRootFiles: Boolean(data.hasRootFiles),
    rootFolderName: data.rootFolderName,
    updatedAtIso: new Date().toISOString(),
  };
  await idbSetMeta(META_GDRIVE_REMOTE_RAKS, payload);
  return payload;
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
  if (doc.kategoriRak) {
    await rememberGdriveCustomRak(doc.kategoriRak);
  }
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
  return sortPelangganLatestFirst(
    enrichPelangganWithSeedBenchmarks(
      existing.map(normalizePelangganRecord),
      fallbackSeed,
    ),
  );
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
  const seedMap = new Map(fallbackSeed.map((item) => [item.id, item]));
  const enriched = existing.map((item) => {
    const seed = seedMap.get(item.id);
    if (!seed) return item;
    return {
      ...item,
      alamatLengkap: item.alamatLengkap ?? seed.alamatLengkap,
      alamatSingkat: item.alamatSingkat || seed.alamatSingkat,
      kontakPerusahaan: item.kontakPerusahaan ?? seed.kontakPerusahaan,
      pic: item.pic ?? seed.pic,
    };
  });
  return [...enriched].sort((a, b) =>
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

const LEGACY_SEED_INDUSTRY_MAP: Record<string, string> = {
  'IFP Smart Board, PC AIO & White Label OEM':
    'Manufaktur Perangkat Elektronik & OEM',
  'Server, Firewall SD-WAN, Switch & CCTV Enterprise':
    'Teknologi Informasi & Infrastruktur Jaringan',
  'Printing & Toner (Mesin Baru, Bekas & Toner)':
    'Perangkat Cetak & Managed Print',
  'Percetakan Komersial, Packaging Custom & Material Signage':
    'Percetakan & Kemasan Komersial',
};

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
  const seedMap = new Map(fallbackSeed.map((item) => [item.id, item]));
  const enriched = existing.map((item) => {
    const normalized = normalizePrincipalRecord(item);
    const seed = seedMap.get(normalized.id);
    const upgradedIndustry =
      seed && LEGACY_SEED_INDUSTRY_MAP[normalized.kategoriUtama]
        ? seed.kategoriUtama
        : normalized.kategoriUtama;
    return {
      ...normalized,
      kategoriUtama: upgradedIndustry,
      ...(!normalized.alamatLengkap && seed?.alamatLengkap
        ? { alamatLengkap: seed.alamatLengkap }
        : {}),
    };
  });
  return sortPrincipalLatestFirst(enriched);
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

export interface LocalEntityExtras {
  riwayat?: import('@/types/blueprint').EntityHistoryNote[];
  berkasTerkirim?: import('@/types/blueprint').SentDocumentRecord[];
}

export async function loadLocalDatabaseExtras(
  entityId: string,
): Promise<LocalEntityExtras> {
  const saved = await idbGetMeta<LocalEntityExtras>(`db_extras_${entityId}`);
  return saved ?? { riwayat: [], berkasTerkirim: [] };
}

export async function saveLocalDatabaseExtras(
  entityId: string,
  extras: LocalEntityExtras,
): Promise<void> {
  await idbSetMeta(`db_extras_${entityId}`, extras);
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
