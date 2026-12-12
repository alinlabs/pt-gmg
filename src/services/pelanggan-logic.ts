import type {
  PelangganProjectItem,
  PelangganProjectKey,
  PelangganProjectProgressLog,
  PelangganProjectStatus,
  PelangganRecord,
} from '@/types/blueprint';

export const PELANGGAN_PROJECT_COLUMNS: readonly {
  key: PelangganProjectKey;
  label: string;
  shortLabel: string;
  kategori: 'Software & Sistem' | 'Hardware & Produksi';
  deskripsi: string;
}[] = [
  {
    key: 'crm',
    label: 'CRM',
    shortLabel: 'CRM',
    kategori: 'Software & Sistem',
    deskripsi: 'Sistem manajemen prospek, pelanggan, dan pipeline penjualan B2B.',
  },
  {
    key: 'hris',
    label: 'HRIS',
    shortLabel: 'HRIS',
    kategori: 'Software & Sistem',
    deskripsi: 'Aplikasi kepegawaian, absensi terintegrasi, cuti, dan administrasi SDM.',
  },
  {
    key: 'finance',
    label: 'Finance',
    shortLabel: 'Finance',
    kategori: 'Software & Sistem',
    deskripsi: 'Sistem keuangan, pembukuan, penagihan invoice, dan pelaporan kas.',
  },
  {
    key: 'it_produk',
    label: 'IT Produk',
    shortLabel: 'IT Produk',
    kategori: 'Hardware & Produksi',
    deskripsi: 'Pengadaan laptop, PC AIO, server, jaringan, CCTV, dan Interactive Flat Panel.',
  },
  {
    key: 'cetakan',
    label: 'Cetakan',
    shortLabel: 'Cetakan',
    kategori: 'Hardware & Produksi',
    deskripsi: 'Commercial printing, kemasan, brosur, stiker branding, dan huruf timbul.',
  },
  {
    key: 'printing_mesin',
    label: 'Printing Mesin',
    shortLabel: 'Printing Mesin',
    kategori: 'Hardware & Produksi',
    deskripsi: 'Pengadaan atau sewa/rental mesin printer multifungsi dan Managed Print Services.',
  },
] as const;

export const PELANGGAN_STATUS_OPTIONS: readonly {
  value: PelangganProjectStatus;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'belum', label: 'Belum Ditawarkan', shortLabel: 'Belum' },
  { value: 'ditawarkan', label: 'Sudah Ditawarkan', shortLabel: 'Ditawarkan' },
  { value: 'proses', label: 'Dalam Proses', shortLabel: 'Proses' },
  { value: 'disetujui', label: 'Deal / Disetujui', shortLabel: 'Deal' },
  { value: 'ditolak', label: 'Ditolak', shortLabel: 'Ditolak' },
] as const;

const VALID_PROJECT_KEYS = new Set<PelangganProjectKey>(
  PELANGGAN_PROJECT_COLUMNS.map((c) => c.key),
);

const VALID_PROJECT_STATUSES = new Set<PelangganProjectStatus>(
  PELANGGAN_STATUS_OPTIONS.map((s) => s.value),
);

export function getPelangganStatusLabel(status: PelangganProjectStatus): string {
  return (
    PELANGGAN_STATUS_OPTIONS.find((s) => s.value === status)?.label ??
    'Belum Ditawarkan'
  );
}

export function getPelangganStatusShortLabel(
  status: PelangganProjectStatus,
): string {
  return (
    PELANGGAN_STATUS_OPTIONS.find((s) => s.value === status)?.shortLabel ??
    'Belum'
  );
}

export function createEmptyProjectsMap(
  nowIso = new Date().toISOString(),
): Record<PelangganProjectKey, PelangganProjectItem> {
  return {
    crm: {
      key: 'crm',
      status: 'belum',
      detailProgress: '',
      updatedAtIso: nowIso,
      updatedByNama: null,
      riwayat: [],
    },
    hris: {
      key: 'hris',
      status: 'belum',
      detailProgress: '',
      updatedAtIso: nowIso,
      updatedByNama: null,
      riwayat: [],
    },
    finance: {
      key: 'finance',
      status: 'belum',
      detailProgress: '',
      updatedAtIso: nowIso,
      updatedByNama: null,
      riwayat: [],
    },
    it_produk: {
      key: 'it_produk',
      status: 'belum',
      detailProgress: '',
      updatedAtIso: nowIso,
      updatedByNama: null,
      riwayat: [],
    },
    cetakan: {
      key: 'cetakan',
      status: 'belum',
      detailProgress: '',
      updatedAtIso: nowIso,
      updatedByNama: null,
      riwayat: [],
    },
    printing_mesin: {
      key: 'printing_mesin',
      status: 'belum',
      detailProgress: '',
      updatedAtIso: nowIso,
      updatedByNama: null,
      riwayat: [],
    },
  };
}

function generateId(prefix: string): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createPelangganRecord(input: {
  id?: string;
  namaPelanggan: string;
  industriPerusahaan: string;
  kontak: string;
  namaPic: string;
  jabatanPic: string;
  catatanUmum?: string;
  createdByNama: string;
  createdAtIso?: string;
}): { ok: true; record: PelangganRecord } | { ok: false; message: string } {
  const namaPelanggan = input.namaPelanggan.trim();
  const industriPerusahaan = input.industriPerusahaan.trim();
  const kontak = input.kontak.trim();
  const namaPic = input.namaPic.trim();
  const jabatanPic = input.jabatanPic.trim();

  if (namaPelanggan.length < 2) {
    return {
      ok: false,
      message: 'Nama pelanggan wajib diisi minimal 2 karakter.',
    };
  }
  if (industriPerusahaan.length < 2) {
    return {
      ok: false,
      message: 'Industri perusahaan wajib diisi minimal 2 karakter.',
    };
  }
  if (kontak.length < 3) {
    return {
      ok: false,
      message: 'Kontak pelanggan (telepon/WhatsApp/email) wajib diisi.',
    };
  }
  if (namaPic.length < 2) {
    return {
      ok: false,
      message: 'Nama PIC wajib diisi minimal 2 karakter.',
    };
  }
  if (jabatanPic.length < 2) {
    return {
      ok: false,
      message: 'Jabatan PIC wajib diisi minimal 2 karakter.',
    };
  }

  const nowIso = input.createdAtIso ?? new Date().toISOString();
  const record: PelangganRecord = {
    id: input.id?.trim() || generateId('plg'),
    namaPelanggan,
    industriPerusahaan,
    kontak,
    namaPic,
    jabatanPic,
    catatanUmum: (input.catatanUmum ?? '').trim(),
    projects: createEmptyProjectsMap(nowIso),
    createdByNama: input.createdByNama.trim() || 'Tim Internal',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  return { ok: true, record };
}

export function updatePelangganProfile(
  existing: PelangganRecord,
  input: {
    namaPelanggan: string;
    industriPerusahaan: string;
    kontak: string;
    namaPic: string;
    jabatanPic: string;
    catatanUmum?: string;
  },
): { ok: true; record: PelangganRecord } | { ok: false; message: string } {
  const validated = createPelangganRecord({
    id: existing.id,
    namaPelanggan: input.namaPelanggan,
    industriPerusahaan: input.industriPerusahaan,
    kontak: input.kontak,
    namaPic: input.namaPic,
    jabatanPic: input.jabatanPic,
    catatanUmum: input.catatanUmum,
    createdByNama: existing.createdByNama,
    createdAtIso: existing.createdAtIso,
  });

  if (!validated.ok) return validated;

  return {
    ok: true,
    record: {
      ...validated.record,
      projects: existing.projects,
      updatedAtIso: new Date().toISOString(),
    },
  };
}

export function updatePelangganProjectProgress(
  existing: PelangganRecord,
  input: {
    projectKey: PelangganProjectKey;
    status: PelangganProjectStatus;
    detailProgress: string;
    estimasiNilaiRp?: number;
    updatedByNama: string;
    updatedAtIso?: string;
  },
): { ok: true; record: PelangganRecord } | { ok: false; message: string } {
  if (!VALID_PROJECT_KEYS.has(input.projectKey)) {
    return { ok: false, message: 'Jenis project tidak dikenali.' };
  }
  if (!VALID_PROJECT_STATUSES.has(input.status)) {
    return { ok: false, message: 'Opsi status project tidak valid.' };
  }

  const cleanDetail = input.detailProgress.trim();
  if (input.status !== 'belum' && cleanDetail.length < 5) {
    return {
      ok: false,
      message:
        'Detail progress wajib diisi (minimal 5 karakter) setiap kali memperbarui status penawaran atau progres project.',
    };
  }

  const nowIso = input.updatedAtIso ?? new Date().toISOString();
  const prevItem = existing.projects[input.projectKey];
  const safeNilai =
    typeof input.estimasiNilaiRp === 'number' &&
    Number.isFinite(input.estimasiNilaiRp) &&
    input.estimasiNilaiRp > 0
      ? Math.round(input.estimasiNilaiRp)
      : undefined;

  const shouldAppendLog =
    cleanDetail.length > 0 &&
    (prevItem.status !== input.status ||
      prevItem.detailProgress !== cleanDetail ||
      prevItem.estimasiNilaiRp !== safeNilai);

  const nextLog: PelangganProjectProgressLog[] = shouldAppendLog
    ? [
        {
          id: generateId('plg_log'),
          status: input.status,
          detail: cleanDetail,
          estimasiNilaiRp: safeNilai,
          olehNama: input.updatedByNama.trim() || 'Tim Internal',
          createdAtIso: nowIso,
        },
        ...prevItem.riwayat,
      ]
    : prevItem.riwayat;

  const nextProject: PelangganProjectItem = {
    key: input.projectKey,
    status: input.status,
    detailProgress: cleanDetail,
    estimasiNilaiRp: safeNilai,
    updatedAtIso: nowIso,
    updatedByNama: input.updatedByNama.trim() || 'Tim Internal',
    riwayat: nextLog,
  };

  return {
    ok: true,
    record: {
      ...existing,
      projects: {
        ...existing.projects,
        [input.projectKey]: nextProject,
      },
      updatedAtIso: nowIso,
    },
  };
}

export interface PelangganDatabaseSummary {
  totalPelanggan: number;
  totalProjectAktif: number;
  ditawarkan: number;
  proses: number;
  disetujui: number;
  ditolak: number;
  belum: number;
  totalEstimasiDealRp: number;
}

export function computePelangganSummary(
  records: readonly PelangganRecord[],
): PelangganDatabaseSummary {
  let ditawarkan = 0;
  let proses = 0;
  let disetujui = 0;
  let ditolak = 0;
  let belum = 0;
  let totalEstimasiDealRp = 0;

  for (const record of records) {
    for (const col of PELANGGAN_PROJECT_COLUMNS) {
      const item = record.projects[col.key];
      if (!item) {
        belum += 1;
        continue;
      }
      if (item.status === 'ditawarkan') ditawarkan += 1;
      else if (item.status === 'proses') proses += 1;
      else if (item.status === 'disetujui') {
        disetujui += 1;
        totalEstimasiDealRp += item.estimasiNilaiRp ?? 0;
      } else if (item.status === 'ditolak') ditolak += 1;
      else belum += 1;
    }
  }

  return {
    totalPelanggan: records.length,
    totalProjectAktif: ditawarkan + proses + disetujui,
    ditawarkan,
    proses,
    disetujui,
    ditolak,
    belum,
    totalEstimasiDealRp,
  };
}

export function sortPelangganLatestFirst(
  records: readonly PelangganRecord[],
): PelangganRecord[] {
  return [...records].sort((a, b) =>
    b.updatedAtIso.localeCompare(a.updatedAtIso),
  );
}

export function filterPelangganRecords(
  records: readonly PelangganRecord[],
  filter: {
    q?: string;
    projectKey?: PelangganProjectKey | 'semua';
    projectStatus?: PelangganProjectStatus | 'semua';
  },
): PelangganRecord[] {
  const q = filter.q?.trim().toLowerCase() ?? '';
  const projectKey = filter.projectKey ?? 'semua';
  const projectStatus = filter.projectStatus ?? 'semua';

  return records.filter((item) => {
    if (projectKey !== 'semua' && projectStatus !== 'semua') {
      if (item.projects[projectKey]?.status !== projectStatus) return false;
    } else if (projectStatus !== 'semua') {
      const hasMatchingStatus = PELANGGAN_PROJECT_COLUMNS.some(
        (col) => item.projects[col.key]?.status === projectStatus,
      );
      if (!hasMatchingStatus) return false;
    } else if (projectKey !== 'semua') {
      const proj = item.projects[projectKey];
      if (!proj || proj.status === 'belum') return false;
    }

    if (q) {
      const baseMatch =
        item.namaPelanggan.toLowerCase().includes(q) ||
        item.industriPerusahaan.toLowerCase().includes(q) ||
        item.kontak.toLowerCase().includes(q) ||
        item.namaPic.toLowerCase().includes(q) ||
        item.jabatanPic.toLowerCase().includes(q) ||
        item.catatanUmum.toLowerCase().includes(q);

      if (baseMatch) return true;

      const projectMatch = PELANGGAN_PROJECT_COLUMNS.some((col) =>
        item.projects[col.key]?.detailProgress.toLowerCase().includes(q),
      );
      return projectMatch;
    }

    return true;
  });
}

function escapeCsvCell(value: string): string {
  const clean = value.replace(/\r?\n/g, ' ');
  if (/[",]/.test(clean)) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

export function buildPelangganCsv(records: readonly PelangganRecord[]): string {
  const headers = [
    'Nama Pelanggan',
    'Industri Perusahaan',
    'Kontak',
    'Nama PIC',
    'Jabatan PIC',
    ...PELANGGAN_PROJECT_COLUMNS.flatMap((c) => [
      `${c.label} (Status)`,
      `${c.label} (Detail Progress)`,
    ]),
  ];

  const rows = records.map((r) => [
    r.namaPelanggan,
    r.industriPerusahaan,
    r.kontak,
    r.namaPic,
    r.jabatanPic,
    ...PELANGGAN_PROJECT_COLUMNS.flatMap((c) => {
      const p = r.projects[c.key];
      return [
        getPelangganStatusLabel(p?.status ?? 'belum'),
        p?.detailProgress ?? '',
      ];
    }),
  ]);

  return [headers, ...rows]
    .map((line) => line.map((cell) => escapeCsvCell(String(cell))).join(','))
    .join('\n');
}
