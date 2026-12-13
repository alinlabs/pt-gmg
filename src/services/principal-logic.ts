import type {
  PrincipalHistoryEntry,
  PrincipalHistoryKategori,
  PrincipalProductItem,
  PrincipalRecord,
  PrincipalStatus,
  PrincipalTier,
} from '@/types/blueprint';

export const PRINCIPAL_TIER_OPTIONS: readonly {
  value: PrincipalTier;
  label: string;
}[] = [
  { value: 'distributor_resmi', label: 'Distributor Resmi' },
  { value: 'authorized_partner', label: 'Authorized Partner' },
  { value: 'oem_factory', label: 'Pabrik / OEM Partner' },
  { value: 'supplier_langsung', label: 'Supplier Langsung' },
] as const;

export const PRINCIPAL_STATUS_OPTIONS: readonly {
  value: PrincipalStatus;
  label: string;
}[] = [
  { value: 'evaluasi', label: 'Dalam Evaluasi' },
  { value: 'aktif', label: 'Aktif Bermitra' },
  { value: 'mou_kontrak', label: 'MOU / Kontrak Resmi' },
  { value: 'nonaktif', label: 'Nonaktif' },
] as const;

export const PRINCIPAL_HISTORY_KATEGORI_OPTIONS: readonly {
  value: PrincipalHistoryKategori;
  label: string;
}[] = [
  { value: 'negosiasi', label: 'Negosiasi / Follow-up' },
  { value: 'pembaruan_harga', label: 'Pembaruan Harga' },
  { value: 'pembelian_po', label: 'PO / Pengadaan' },
  { value: 'status_kemitraan', label: 'Perubahan Status Kemitraan' },
  { value: 'produk_baru', label: 'Penambahan / Update Produk' },
  { value: 'pendaftaran', label: 'Pendaftaran Awal' },
] as const;

const VALID_TIERS = new Set<PrincipalTier>(
  PRINCIPAL_TIER_OPTIONS.map((t) => t.value),
);
const VALID_STATUSES = new Set<PrincipalStatus>(
  PRINCIPAL_STATUS_OPTIONS.map((s) => s.value),
);
const VALID_HISTORY_KATEGORI = new Set<PrincipalHistoryKategori>(
  PRINCIPAL_HISTORY_KATEGORI_OPTIONS.map((k) => k.value),
);

export function getPrincipalTierLabel(tier: PrincipalTier): string {
  return (
    PRINCIPAL_TIER_OPTIONS.find((t) => t.value === tier)?.label ??
    'Supplier Langsung'
  );
}

export function getPrincipalStatusLabel(status: PrincipalStatus): string {
  return (
    PRINCIPAL_STATUS_OPTIONS.find((s) => s.value === status)?.label ??
    'Dalam Evaluasi'
  );
}

export function getPrincipalHistoryKategoriLabel(
  kategori: PrincipalHistoryKategori,
): string {
  return (
    PRINCIPAL_HISTORY_KATEGORI_OPTIONS.find((k) => k.value === kategori)
      ?.label ?? 'Catatan Aktivitas'
  );
}

function generateLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function sortPrincipalLatestFirst(
  records: readonly PrincipalRecord[],
): PrincipalRecord[] {
  return [...records].sort((a, b) =>
    b.updatedAtIso.localeCompare(a.updatedAtIso),
  );
}

export function normalizePrincipalRecord(
  record: PrincipalRecord,
): PrincipalRecord {
  const tier = VALID_TIERS.has(record.tierKemitraan)
    ? record.tierKemitraan
    : 'supplier_langsung';
  const status = VALID_STATUSES.has(record.statusKerjasama)
    ? record.statusKerjasama
    : 'evaluasi';

  const produk: PrincipalProductItem[] = Array.isArray(record.produk)
    ? record.produk.map((p) => ({
        ...p,
        hargaPrincipalRp: Math.max(0, Math.round(Number(p.hargaPrincipalRp) || 0)),
        hargaJualRp: Math.max(0, Math.round(Number(p.hargaJualRp) || 0)),
        satuan: p.satuan?.trim() || 'Unit',
        aktif: p.aktif !== false,
      }))
    : [];

  let riwayat: PrincipalHistoryEntry[] = Array.isArray(record.riwayat)
    ? [...record.riwayat].sort((a, b) =>
        b.createdAtIso.localeCompare(a.createdAtIso),
      )
    : [];

  if (riwayat.length === 0) {
    riwayat = [
      {
        id: `his_init_${record.id}`,
        kategori: 'pendaftaran',
        judul: 'Data principal terdaftar',
        detail:
          record.catatanUmum?.trim() ||
          `Principal ${record.namaPrincipal} tercatat pada sistem internal.`,
        statusBaru: status,
        olehNama: record.createdByNama || 'Tim Internal',
        createdAtIso: record.createdAtIso || record.updatedAtIso,
      },
    ];
  }

  return {
    ...record,
    tierKemitraan: tier,
    statusKerjasama: status,
    produk,
    riwayat,
  };
}

export function createPrincipalRecord(input: {
  id?: string;
  namaPrincipal: string;
  kategoriUtama: string;
  tierKemitraan: PrincipalTier;
  statusKerjasama: PrincipalStatus;
  kotaNegara: string;
  website?: string;
  namaPic: string;
  jabatanPic: string;
  kontak: string;
  catatanUmum?: string;
  createdByNama: string;
  createdAtIso?: string;
}): { ok: true; record: PrincipalRecord } | { ok: false; message: string } {
  const namaPrincipal = input.namaPrincipal.trim();
  const kategoriUtama = input.kategoriUtama.trim();
  const kotaNegara = input.kotaNegara.trim();
  const namaPic = input.namaPic.trim();
  const jabatanPic = input.jabatanPic.trim();
  const kontak = input.kontak.trim();
  const website = input.website?.trim() ?? '';
  const catatanUmum = input.catatanUmum?.trim() ?? '';

  if (namaPrincipal.length < 2) {
    return {
      ok: false,
      message: 'Nama Principal wajib diisi minimal 2 karakter.',
    };
  }
  if (kategoriUtama.length < 2) {
    return {
      ok: false,
      message: 'Kategori / fokus lini principal wajib diisi.',
    };
  }
  if (kotaNegara.length < 2) {
    return {
      ok: false,
      message: 'Kota / negara asal principal wajib diisi.',
    };
  }
  if (namaPic.length < 2 || kontak.length < 4) {
    return {
      ok: false,
      message: 'Nama PIC dan kontak resmi principal wajib diisi.',
    };
  }
  if (!VALID_TIERS.has(input.tierKemitraan)) {
    return { ok: false, message: 'Tier kemitraan principal tidak valid.' };
  }
  if (!VALID_STATUSES.has(input.statusKerjasama)) {
    return { ok: false, message: 'Status kerjasama principal tidak valid.' };
  }

  const nowIso = input.createdAtIso ?? new Date().toISOString();
  const id = input.id?.trim() || generateLocalId('prc');
  const actor = input.createdByNama.trim() || 'Tim Internal';

  const initialHistory: PrincipalHistoryEntry = {
    id: generateLocalId('prchis'),
    kategori: 'pendaftaran',
    judul: 'Pendaftaran Principal Baru',
    detail:
      catatanUmum ||
      `Principal ${namaPrincipal} (${getPrincipalTierLabel(input.tierKemitraan)}) didaftarkan dengan status ${getPrincipalStatusLabel(input.statusKerjasama)}.`,
    statusBaru: input.statusKerjasama,
    olehNama: actor,
    createdAtIso: nowIso,
  };

  return {
    ok: true,
    record: {
      id,
      namaPrincipal,
      kategoriUtama,
      tierKemitraan: input.tierKemitraan,
      statusKerjasama: input.statusKerjasama,
      kotaNegara,
      website,
      namaPic,
      jabatanPic: jabatanPic || 'Account Manager',
      kontak,
      catatanUmum,
      produk: [],
      riwayat: [initialHistory],
      createdByNama: actor,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },
  };
}

export function updatePrincipalProfile(
  record: PrincipalRecord,
  input: {
    namaPrincipal: string;
    kategoriUtama: string;
    tierKemitraan: PrincipalTier;
    statusKerjasama: PrincipalStatus;
    kotaNegara: string;
    website?: string;
    namaPic: string;
    jabatanPic: string;
    kontak: string;
    catatanUmum?: string;
    updatedByNama: string;
    nowIso?: string;
  },
): { ok: true; record: PrincipalRecord } | { ok: false; message: string } {
  const namaPrincipal = input.namaPrincipal.trim();
  const kategoriUtama = input.kategoriUtama.trim();
  const kotaNegara = input.kotaNegara.trim();
  const namaPic = input.namaPic.trim();
  const jabatanPic = input.jabatanPic.trim();
  const kontak = input.kontak.trim();
  const website = input.website?.trim() ?? '';
  const catatanUmum = input.catatanUmum?.trim() ?? '';

  if (namaPrincipal.length < 2 || kategoriUtama.length < 2) {
    return {
      ok: false,
      message: 'Nama principal dan kategori utama wajib diisi.',
    };
  }
  if (kotaNegara.length < 2 || namaPic.length < 2 || kontak.length < 4) {
    return {
      ok: false,
      message: 'Kota/negara, nama PIC, dan kontak wajib diisi lengkap.',
    };
  }
  if (!VALID_TIERS.has(input.tierKemitraan)) {
    return { ok: false, message: 'Tier kemitraan tidak valid.' };
  }
  if (!VALID_STATUSES.has(input.statusKerjasama)) {
    return { ok: false, message: 'Status kerjasama tidak valid.' };
  }

  const nowIso = input.nowIso ?? new Date().toISOString();
  const actor = input.updatedByNama.trim() || 'Tim Internal';
  const normalized = normalizePrincipalRecord(record);

  const nextRiwayat = [...normalized.riwayat];
  const statusChanged = normalized.statusKerjasama !== input.statusKerjasama;
  const tierChanged = normalized.tierKemitraan !== input.tierKemitraan;

  if (statusChanged || tierChanged) {
    const parts: string[] = [];
    if (statusChanged) {
      parts.push(
        `Status kerjasama berubah dari ${getPrincipalStatusLabel(normalized.statusKerjasama)} menjadi ${getPrincipalStatusLabel(input.statusKerjasama)}.`,
      );
    }
    if (tierChanged) {
      parts.push(
        `Tier diperbarui dari ${getPrincipalTierLabel(normalized.tierKemitraan)} menjadi ${getPrincipalTierLabel(input.tierKemitraan)}.`,
      );
    }
    if (catatanUmum && catatanUmum !== normalized.catatanUmum) {
      parts.push(`Catatan: ${catatanUmum}`);
    }

    nextRiwayat.unshift({
      id: generateLocalId('prchis'),
      kategori: 'status_kemitraan',
      judul: statusChanged
        ? `Perubahan status ke ${getPrincipalStatusLabel(input.statusKerjasama)}`
        : 'Pembaruan profil & tier kemitraan',
      detail: parts.join(' '),
      statusLama: normalized.statusKerjasama,
      statusBaru: input.statusKerjasama,
      olehNama: actor,
      createdAtIso: nowIso,
    });
  }

  return {
    ok: true,
    record: {
      ...normalized,
      namaPrincipal,
      kategoriUtama,
      tierKemitraan: input.tierKemitraan,
      statusKerjasama: input.statusKerjasama,
      kotaNegara,
      website,
      namaPic,
      jabatanPic: jabatanPic || normalized.jabatanPic,
      kontak,
      catatanUmum,
      riwayat: nextRiwayat,
      updatedAtIso: nowIso,
    },
  };
}

export function upsertPrincipalProduct(
  record: PrincipalRecord,
  input: {
    id?: string;
    namaProduk: string;
    sku?: string;
    kategoriProduk: string;
    satuan: string;
    hargaPrincipalRp: number;
    hargaJualRp: number;
    garansiSla?: string;
    spesifikasi?: string;
    aktif?: boolean;
    catatanPerubahan?: string;
    updatedByNama: string;
    nowIso?: string;
  },
): { ok: true; record: PrincipalRecord } | { ok: false; message: string } {
  const namaProduk = input.namaProduk.trim();
  const sku = input.sku?.trim() ?? '';
  const kategoriProduk = input.kategoriProduk.trim();
  const satuan = input.satuan.trim() || 'Unit';
  const garansiSla = input.garansiSla?.trim() ?? '';
  const spesifikasi = input.spesifikasi?.trim() ?? '';
  const catatanPerubahan = input.catatanPerubahan?.trim() ?? '';
  const hargaPrincipalRp = Math.round(Number(input.hargaPrincipalRp));
  const hargaJualRp = Math.round(Number(input.hargaJualRp));

  if (namaProduk.length < 2) {
    return {
      ok: false,
      message: 'Nama produk principal wajib diisi minimal 2 karakter.',
    };
  }
  if (kategoriProduk.length < 2) {
    return {
      ok: false,
      message: 'Kategori produk wajib diisi.',
    };
  }
  if (!Number.isFinite(hargaPrincipalRp) || hargaPrincipalRp <= 0) {
    return {
      ok: false,
      message: 'Harga Principal (modal/beli) wajib lebih dari Rp 0.',
    };
  }
  if (!Number.isFinite(hargaJualRp) || hargaJualRp < 0) {
    return {
      ok: false,
      message: 'Harga jual rekomendasi tidak valid.',
    };
  }

  const normalized = normalizePrincipalRecord(record);
  const nowIso = input.nowIso ?? new Date().toISOString();
  const actor = input.updatedByNama.trim() || 'Tim Internal';

  const existingIdx = input.id
    ? normalized.produk.findIndex((p) => p.id === input.id)
    : -1;
  const existing = existingIdx >= 0 ? normalized.produk[existingIdx] : null;

  const productId = existing?.id || input.id?.trim() || generateLocalId('prd');
  const nextProduct: PrincipalProductItem = {
    id: productId,
    namaProduk,
    sku: sku || `SKU-${productId.slice(-5).toUpperCase()}`,
    kategoriProduk,
    satuan,
    hargaPrincipalRp,
    hargaJualRp,
    garansiSla,
    spesifikasi,
    aktif: input.aktif !== false,
    updatedAtIso: nowIso,
    updatedByNama: actor,
  };

  const nextProduk = [...normalized.produk];
  if (existingIdx >= 0) {
    nextProduk[existingIdx] = nextProduct;
  } else {
    nextProduk.unshift(nextProduct);
  }

  const nextRiwayat = [...normalized.riwayat];
  if (!existing) {
    nextRiwayat.unshift({
      id: generateLocalId('prchis'),
      kategori: 'produk_baru',
      judul: `Produk baru ditambahkan: ${namaProduk}`,
      detail:
        catatanPerubahan ||
        `Menambahkan produk ${namaProduk} (${nextProduct.sku}) dengan harga principal Rp ${hargaPrincipalRp.toLocaleString('id-ID')} / ${satuan} dan rekomendasi jual Rp ${hargaJualRp.toLocaleString('id-ID')}.`,
      produkNama: namaProduk,
      hargaBaruRp: hargaPrincipalRp,
      olehNama: actor,
      createdAtIso: nowIso,
    });
  } else {
    const principalPriceChanged = existing.hargaPrincipalRp !== hargaPrincipalRp;
    const jualPriceChanged = existing.hargaJualRp !== hargaJualRp;

    if (principalPriceChanged || jualPriceChanged) {
      const priceNotes: string[] = [];
      if (principalPriceChanged) {
        priceNotes.push(
          `Harga principal berubah dari Rp ${existing.hargaPrincipalRp.toLocaleString('id-ID')} menjadi Rp ${hargaPrincipalRp.toLocaleString('id-ID')}.`,
        );
      }
      if (jualPriceChanged) {
        priceNotes.push(
          `Harga jual rekomendasi diperbarui dari Rp ${existing.hargaJualRp.toLocaleString('id-ID')} menjadi Rp ${hargaJualRp.toLocaleString('id-ID')}.`,
        );
      }
      if (catatanPerubahan) {
        priceNotes.push(catatanPerubahan);
      }

      nextRiwayat.unshift({
        id: generateLocalId('prchis'),
        kategori: 'pembaruan_harga',
        judul: `Pembaruan harga: ${namaProduk}`,
        detail: priceNotes.join(' '),
        produkNama: namaProduk,
        hargaLamaRp: existing.hargaPrincipalRp,
        hargaBaruRp: hargaPrincipalRp,
        olehNama: actor,
        createdAtIso: nowIso,
      });
    } else {
      nextRiwayat.unshift({
        id: generateLocalId('prchis'),
        kategori: 'produk_baru',
        judul: `Pembaruan informasi produk: ${namaProduk}`,
        detail:
          catatanPerubahan ||
          `Memperbarui detail spesifikasi/garansi produk ${namaProduk} (${nextProduct.sku}).`,
        produkNama: namaProduk,
        hargaBaruRp: hargaPrincipalRp,
        olehNama: actor,
        createdAtIso: nowIso,
      });
    }
  }

  return {
    ok: true,
    record: {
      ...normalized,
      produk: nextProduk,
      riwayat: nextRiwayat,
      updatedAtIso: nowIso,
    },
  };
}

export function removePrincipalProduct(
  record: PrincipalRecord,
  productId: string,
  updatedByNama: string,
  nowIso = new Date().toISOString(),
): PrincipalRecord {
  const normalized = normalizePrincipalRecord(record);
  const target = normalized.produk.find((p) => p.id === productId);
  if (!target) return normalized;

  const nextProduk = normalized.produk.filter((p) => p.id !== productId);
  const nextRiwayat: PrincipalHistoryEntry[] = [
    {
      id: generateLocalId('prchis'),
      kategori: 'produk_baru',
      judul: `Produk dihapus dari daftar aktif: ${target.namaProduk}`,
      detail: `Produk ${target.namaProduk} (${target.sku}) dengan harga principal terakhir Rp ${target.hargaPrincipalRp.toLocaleString('id-ID')} dihapus oleh ${updatedByNama || 'Tim Internal'}.`,
      produkNama: target.namaProduk,
      hargaLamaRp: target.hargaPrincipalRp,
      olehNama: updatedByNama || 'Tim Internal',
      createdAtIso: nowIso,
    },
    ...normalized.riwayat,
  ];

  return {
    ...normalized,
    produk: nextProduk,
    riwayat: nextRiwayat,
    updatedAtIso: nowIso,
  };
}

export function appendPrincipalHistory(
  record: PrincipalRecord,
  input: {
    kategori: PrincipalHistoryKategori;
    judul: string;
    detail: string;
    produkNama?: string;
    hargaLamaRp?: number;
    hargaBaruRp?: number;
    olehNama: string;
    nowIso?: string;
  },
): { ok: true; record: PrincipalRecord } | { ok: false; message: string } {
  const kategori = VALID_HISTORY_KATEGORI.has(input.kategori)
    ? input.kategori
    : 'negosiasi';
  const judul = input.judul.trim();
  const detail = input.detail.trim();

  if (judul.length < 3) {
    return {
      ok: false,
      message: 'Judul aktivitas / riwayat wajib diisi minimal 3 karakter.',
    };
  }
  if (detail.length < 5) {
    return {
      ok: false,
      message: 'Keterangan riwayat wajib diisi minimal 5 karakter.',
    };
  }

  const normalized = normalizePrincipalRecord(record);
  const nowIso = input.nowIso ?? new Date().toISOString();
  const actor = input.olehNama.trim() || 'Tim Internal';

  const entry: PrincipalHistoryEntry = {
    id: generateLocalId('prchis'),
    kategori,
    judul,
    detail,
    ...(input.produkNama?.trim() ? { produkNama: input.produkNama.trim() } : {}),
    ...(typeof input.hargaLamaRp === 'number' && Number.isFinite(input.hargaLamaRp)
      ? { hargaLamaRp: Math.max(0, Math.round(input.hargaLamaRp)) }
      : {}),
    ...(typeof input.hargaBaruRp === 'number' && Number.isFinite(input.hargaBaruRp)
      ? { hargaBaruRp: Math.max(0, Math.round(input.hargaBaruRp)) }
      : {}),
    olehNama: actor,
    createdAtIso: nowIso,
  };

  return {
    ok: true,
    record: {
      ...normalized,
      riwayat: [entry, ...normalized.riwayat],
      updatedAtIso: nowIso,
    },
  };
}

export function computeProductMarginPersen(
  hargaPrincipalRp: number,
  hargaJualRp: number,
): number | null {
  if (hargaPrincipalRp <= 0 || hargaJualRp <= 0) return null;
  const margin = ((hargaJualRp - hargaPrincipalRp) / hargaJualRp) * 100;
  return Math.round(margin * 10) / 10;
}

export function computePrincipalPriceRange(
  produk: readonly PrincipalProductItem[],
): { minRp: number; maxRp: number } | null {
  const activePrices = produk
    .map((p) => p.hargaPrincipalRp)
    .filter((n) => Number.isFinite(n) && n > 0);
  if (activePrices.length === 0) return null;
  return {
    minRp: Math.min(...activePrices),
    maxRp: Math.max(...activePrices),
  };
}

export interface PrincipalSummary {
  totalPrincipal: number;
  aktifDanMou: number;
  totalProduk: number;
  totalRiwayat: number;
  rataRataMarginPersen: number;
}

export function computePrincipalSummary(
  records: readonly PrincipalRecord[],
): PrincipalSummary {
  let aktifDanMou = 0;
  let totalProduk = 0;
  let totalRiwayat = 0;
  let marginSum = 0;
  let marginCount = 0;

  for (const rec of records) {
    if (
      rec.statusKerjasama === 'aktif' ||
      rec.statusKerjasama === 'mou_kontrak'
    ) {
      aktifDanMou += 1;
    }
    const products = Array.isArray(rec.produk) ? rec.produk : [];
    totalProduk += products.length;
    totalRiwayat += Array.isArray(rec.riwayat) ? rec.riwayat.length : 0;

    for (const prod of products) {
      const m = computeProductMarginPersen(
        prod.hargaPrincipalRp,
        prod.hargaJualRp,
      );
      if (m !== null) {
        marginSum += m;
        marginCount += 1;
      }
    }
  }

  return {
    totalPrincipal: records.length,
    aktifDanMou,
    totalProduk,
    totalRiwayat,
    rataRataMarginPersen:
      marginCount > 0 ? Math.round((marginSum / marginCount) * 10) / 10 : 0,
  };
}

export function filterPrincipalRecords(
  records: readonly PrincipalRecord[],
  filter: {
    q?: string;
    tier?: PrincipalTier | 'semua';
    status?: PrincipalStatus | 'semua';
  },
): PrincipalRecord[] {
  const q = filter.q?.trim().toLowerCase() ?? '';
  const tier = filter.tier ?? 'semua';
  const status = filter.status ?? 'semua';

  return records.filter((rec) => {
    if (tier !== 'semua' && rec.tierKemitraan !== tier) return false;
    if (status !== 'semua' && rec.statusKerjasama !== status) return false;
    if (!q) return true;

    const haystacks = [
      rec.namaPrincipal,
      rec.kategoriUtama,
      rec.kotaNegara,
      rec.namaPic,
      rec.jabatanPic,
      rec.kontak,
      rec.catatanUmum,
      ...rec.produk.flatMap((p) => [
        p.namaProduk,
        p.sku,
        p.kategoriProduk,
        p.spesifikasi,
      ]),
      ...rec.riwayat.flatMap((h) => [
        h.judul,
        h.detail,
        h.produkNama ?? '',
      ]),
    ];

    return haystacks.some((item) => item.toLowerCase().includes(q));
  });
}

function escapeCsvCell(raw: string): string {
  const safe = raw.replace(/\r?\n/g, ' ');
  if (safe.includes(',') || safe.includes('"') || safe.includes(';')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildPrincipalCsv(records: readonly PrincipalRecord[]): string {
  const headers = [
    'Nama Principal',
    'Kategori Utama',
    'Tier Kemitraan',
    'Status Kerjasama',
    'Kota / Negara',
    'Nama PIC',
    'Jabatan PIC',
    'Kontak',
    'Jumlah Produk',
    'Daftar Produk & Harga Principal',
    'Jumlah History',
    'Update Terakhir',
  ];

  const rows = records.map((rec) => {
    const productSummary =
      rec.produk.length > 0
        ? rec.produk
            .map(
              (p) =>
                `${p.namaProduk} (${p.sku}): Modal Rp ${p.hargaPrincipalRp.toLocaleString('id-ID')} / Jual Rp ${p.hargaJualRp.toLocaleString('id-ID')}`,
            )
            .join(' | ')
        : 'Belum ada produk';

    return [
      rec.namaPrincipal,
      rec.kategoriUtama,
      getPrincipalTierLabel(rec.tierKemitraan),
      getPrincipalStatusLabel(rec.statusKerjasama),
      rec.kotaNegara,
      rec.namaPic,
      rec.jabatanPic,
      rec.kontak,
      String(rec.produk.length),
      productSummary,
      String(rec.riwayat.length),
      rec.updatedAtIso.slice(0, 10),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
