import { normalizeIndonesiaPhoneForStorage } from '@/lib/utilitas/number-input';
import {
  isValidLatitudeLongitude,
  resolveCityDefaultCoords,
  type UnifiedMapPin,
} from '@/services/geomarketing-logic';
import {
  buildPrincipalCsv,
  createPrincipalRecord,
  normalizePrincipalStatus,
} from '@/services/principal-logic';
import type {
  AlamatHirarki,
  GeoMarketingPin,
  KlienPicInfo,
  KontakSaluran,
  PrincipalRecord,
  PrincipalStatus,
  PrincipalTier,
} from '@/types/blueprint';
import {
  formatAlamatSingkat,
  hasAnyAlamatHirarki,
  normalizeAlamatHirarki,
  padRtRw,
  sanitizeDigits,
} from './address-helpers';
import {
  getKlienKategoriLabel,
  normalizeKlienKategori,
} from './klien-kategori';

function escapeCsvCell(raw: string): string {
  const safe = raw.replace(/\r?\n/g, ' ');
  if (safe.includes(',') || safe.includes('"') || safe.includes(';')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildKlienCsv(pins: readonly UnifiedMapPin[]): string {
  const headers = [
    'Nama Klien',
    'Jenis',
    'Industri',
    'Kota / Provinsi',
    'Provinsi',
    'Kota / Kabupaten',
    'Kecamatan',
    'Desa / Kelurahan',
    'Detail Alamat',
    'RT',
    'RW',
    'Kode Pos',
    'Alamat',
    'Web',
    'Telpon',
    'Whatsapp',
    'Email',
    'Nama PIC',
    'Jabatan PIC',
    'Whatsapp PIC',
    'Email PIC',
    'PIC / Kontak',
    'Estimasi Nilai (Juta Rp)',
    'Latitude',
    'Longitude',
    'Catatan',
  ];

  const rows = pins.map((pin) => {
    const al = pin.alamatLengkap;
    const kp = pin.kontakPerusahaan;
    const pic = pin.pic;
    return [
      pin.namaLokasi,
      getKlienKategoriLabel(pin.kategori),
      pin.industri,
      pin.kotaProvinsi,
      al?.provinsi ?? '',
      al?.kotaKab ?? '',
      al?.kecamatan ?? '',
      al?.desaKelurahan ?? '',
      al?.detailJalan ?? '',
      al?.rt ? padRtRw(al.rt) : '',
      al?.rw ? padRtRw(al.rw) : '',
      al?.kodePos ? sanitizeDigits(al.kodePos, 5) : '',
      pin.alamatSingkat,
      kp?.website ?? '',
      kp?.telepon ?? '',
      kp?.whatsapp ?? '',
      kp?.email ?? '',
      pic?.nama ?? '',
      pic?.jabatan ?? '',
      pic?.whatsapp ?? '',
      pic?.email ?? '',
      pin.kontakPic,
      String(pin.estimasiNilaiJutaRp || 0),
      String(pin.latitude),
      String(pin.longitude),
      pin.catatanLapangan,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function buildKlienJson(pins: readonly UnifiedMapPin[]): string {
  return JSON.stringify(
    pins.map((pin) => ({
      id: pin.id,
      namaLokasi: pin.namaLokasi,
      kategori: pin.kategori,
      industri: pin.industri,
      kotaProvinsi: pin.kotaProvinsi,
      alamatSingkat: pin.alamatSingkat,
      ...(pin.alamatLengkap ? { alamatLengkap: pin.alamatLengkap } : {}),
      kontakPic: pin.kontakPic,
      ...(pin.kontakPerusahaan
        ? { kontakPerusahaan: pin.kontakPerusahaan }
        : {}),
      ...(pin.pic ? { pic: pin.pic } : {}),
      divisiMinat: pin.divisiMinat,
      statusPipeline: pin.statusPipeline,
      estimasiNilaiJutaRp: pin.estimasiNilaiJutaRp,
      latitude: pin.latitude,
      longitude: pin.longitude,
      catatanLapangan: pin.catatanLapangan,
    })),
    null,
    2,
  );
}

export function buildMitraCsv(principals: readonly PrincipalRecord[]): string {
  return buildPrincipalCsv(principals);
}

export function buildMitraJson(principals: readonly PrincipalRecord[]): string {
  return JSON.stringify(principals, null, 2);
}

export function parseCsvTable(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function normalizeHeaderKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickField(
  obj: Record<string, unknown>,
  aliases: readonly string[],
): string {
  const normalizedMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    normalizedMap.set(normalizeHeaderKey(k), v);
  }
  for (const alias of aliases) {
    const val = normalizedMap.get(normalizeHeaderKey(alias));
    if (val !== undefined && val !== null && String(val).trim().length > 0) {
      return String(val).trim();
    }
  }
  return '';
}

function extractRawObjects(
  fileName: string,
  content: string,
): { ok: true; objects: Record<string, unknown>[] } | { ok: false; message: string } {
  const lowerName = fileName.toLowerCase();
  const trimmed = content.trim();
  if (!trimmed) {
    return { ok: false, message: 'Isi berkas kosong.' };
  }

  if (lowerName.endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return {
          ok: true,
          objects: parsed.filter(
            (x): x is Record<string, unknown> =>
              Boolean(x) && typeof x === 'object' && !Array.isArray(x),
          ),
        };
      }
      if (parsed && typeof parsed === 'object') {
        const record = parsed as Record<string, unknown>;
        const list = record.items ?? record.data ?? record.records;
        if (Array.isArray(list)) {
          return {
            ok: true,
            objects: list.filter(
              (x): x is Record<string, unknown> =>
                Boolean(x) && typeof x === 'object' && !Array.isArray(x),
            ),
          };
        }
        return { ok: true, objects: [record] };
      }
      return { ok: false, message: 'Format JSON tidak dikenali.' };
    } catch {
      return { ok: false, message: 'Berkas JSON tidak valid atau rusak.' };
    }
  }

  const table = parseCsvTable(trimmed);
  if (table.length < 2) {
    return {
      ok: false,
      message: 'Berkas CSV minimal harus memiliki 1 baris header dan 1 baris data.',
    };
  }
  const headers = table[0] ?? [];
  const objects = table.slice(1).map((cols) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
  return { ok: true, objects };
}

function generateImportId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function parseKlienImportFile(
  fileName: string,
  content: string,
  actorName: string,
): { ok: true; pins: GeoMarketingPin[] } | { ok: false; message: string } {
  const extracted = extractRawObjects(fileName, content);
  if (!extracted.ok) return extracted;

  const nowIso = new Date().toISOString();
  const pins: GeoMarketingPin[] = [];

  for (const obj of extracted.objects) {
    const namaLokasi = pickField(obj, [
      'namaLokasi',
      'namaKlien',
      'nama',
      'name',
      'perusahaan',
    ]);
    if (namaLokasi.length < 2) continue;

    const rawJenis = pickField(obj, ['kategori', 'jenis', 'status', 'type']).toLowerCase();
    const kategori: GeoMarketingPin['kategori'] = normalizeKlienKategori(rawJenis);

    const nestedAlamat =
      obj.alamatLengkap && typeof obj.alamatLengkap === 'object'
        ? (obj.alamatLengkap as Partial<AlamatHirarki>)
        : null;
    const rawAlamatHirarki: Partial<AlamatHirarki> = {
      provinsiId: nestedAlamat?.provinsiId ?? '',
      provinsi: nestedAlamat?.provinsi || pickField(obj, ['provinsi', 'province']),
      kotaKabId: nestedAlamat?.kotaKabId ?? '',
      kotaKab:
        nestedAlamat?.kotaKab ||
        pickField(obj, ['kotaKab', 'kotaKabupaten', 'kabupaten', 'regency']),
      kecamatanId: nestedAlamat?.kecamatanId ?? '',
      kecamatan: nestedAlamat?.kecamatan || pickField(obj, ['kecamatan', 'district']),
      desaKelurahanId: nestedAlamat?.desaKelurahanId ?? '',
      desaKelurahan:
        nestedAlamat?.desaKelurahan ||
        pickField(obj, ['desaKelurahan', 'desa', 'kelurahan', 'village']),
      detailJalan:
        nestedAlamat?.detailJalan ||
        pickField(obj, ['detailAlamat', 'detailJalan', 'jalan', 'street']),
      rt: nestedAlamat?.rt || pickField(obj, ['rt']),
      rw: nestedAlamat?.rw || pickField(obj, ['rw']),
      kodePos: nestedAlamat?.kodePos || pickField(obj, ['kodePos', 'postalCode']),
    };
    const alamatLengkap = hasAnyAlamatHirarki(rawAlamatHirarki)
      ? normalizeAlamatHirarki(rawAlamatHirarki)
      : undefined;

    const kotaProvinsi =
      pickField(obj, ['kotaProvinsi', 'kota', 'city', 'lokasi']) ||
      alamatLengkap?.kotaKab ||
      'Jakarta';
    const industri =
      pickField(obj, ['industri', 'industry', 'bidang', 'sektor']) || 'Umum / Lainnya';
    const alamatSingkat =
      pickField(obj, ['alamatSingkat', 'alamat', 'address']) ||
      (alamatLengkap ? formatAlamatSingkat(alamatLengkap) : '');
    const nestedKontak =
      obj.kontakPerusahaan && typeof obj.kontakPerusahaan === 'object'
        ? (obj.kontakPerusahaan as Partial<KontakSaluran>)
        : null;
    const kontakPerusahaan: KontakSaluran = {
      website: nestedKontak?.website || pickField(obj, ['website', 'web']),
      telepon: normalizeIndonesiaPhoneForStorage(
        nestedKontak?.telepon || pickField(obj, ['telepon', 'telpon', 'phone']),
      ),
      whatsapp: normalizeIndonesiaPhoneForStorage(
        nestedKontak?.whatsapp || pickField(obj, ['whatsapp', 'wa']),
      ),
      email: nestedKontak?.email || pickField(obj, ['email']),
    };
    const hasKontakPerusahaan = Boolean(
      kontakPerusahaan.website ||
        kontakPerusahaan.telepon ||
        kontakPerusahaan.whatsapp ||
        kontakPerusahaan.email,
    );

    const nestedPic =
      obj.pic && typeof obj.pic === 'object'
        ? (obj.pic as Partial<KlienPicInfo>)
        : null;
    const pic: KlienPicInfo = {
      nama: nestedPic?.nama || pickField(obj, ['namaPic', 'picNama']),
      jabatan: nestedPic?.jabatan || pickField(obj, ['jabatanPic', 'picJabatan']),
      whatsapp: normalizeIndonesiaPhoneForStorage(
        nestedPic?.whatsapp || pickField(obj, ['whatsappPic', 'picWhatsapp']),
      ),
      email: nestedPic?.email || pickField(obj, ['emailPic', 'picEmail']),
    };
    const hasPic = Boolean(
      pic.nama || pic.jabatan || pic.whatsapp || pic.email,
    );

    const kontakPic =
      pickField(obj, ['kontakPic', 'pic', 'kontak', 'contact']) ||
      (pic.nama
        ? pic.jabatan
          ? `${pic.nama} (${pic.jabatan})`
          : pic.nama
        : '');
    const catatanLapangan = pickField(obj, ['catatanLapangan', 'catatan', 'notes']);
    const estimasiRaw = Number(
      pickField(obj, ['estimasiNilaiJutaRp', 'estimasi', 'nilai']).replace(/[^\d.-]/g, ''),
    );
    const estimasiNilaiJutaRp = Number.isFinite(estimasiRaw)
      ? Math.max(0, Math.round(estimasiRaw))
      : 0;

    const rawLat = pickField(obj, ['latitude', 'lat']);
    const rawLng = pickField(obj, ['longitude', 'lng', 'lon']);
    let lat = rawLat !== '' ? Number(rawLat) : Number.NaN;
    let lng = rawLng !== '' ? Number(rawLng) : Number.NaN;
    if (!isValidLatitudeLongitude(lat, lng)) {
      const preset = resolveCityDefaultCoords(kotaProvinsi);
      lat = preset?.latitude ?? -6.2088;
      lng = preset?.longitude ?? 106.8456;
    }

    pins.push({
      id: generateImportId('geo_imp'),
      namaLokasi,
      kategori,
      industri,
      kotaProvinsi,
      alamatSingkat,
      ...(alamatLengkap ? { alamatLengkap } : {}),
      kontakPic,
      ...(hasKontakPerusahaan ? { kontakPerusahaan } : {}),
      ...(hasPic ? { pic } : {}),
      divisiMinat: 'gmg_technology',
      statusPipeline:
        kategori === 'klien'
          ? 'aktif_kerjasama'
          : kategori === 'qualified'
            ? 'negosiasi'
            : kategori === 'prospek'
              ? 'presentasi_penawaran'
              : 'prospek_baru',
      estimasiNilaiJutaRp,
      latitude: lat,
      longitude: lng,
      catatanLapangan,
      createdByNama: actorName || 'Tim Internal',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    });
  }

  if (pins.length === 0) {
    return {
      ok: false,
      message: 'Tidak ada data klien valid yang ditemukan pada berkas.',
    };
  }

  return { ok: true, pins };
}

function normalizeTier(raw: string): PrincipalTier {
  const s = raw.toLowerCase();
  if (s.includes('oem') || s.includes('pabrik')) return 'oem_factory';
  if (s.includes('distributor')) return 'distributor_resmi';
  if (s.includes('authorized') || s.includes('resmi')) return 'authorized_partner';
  return 'supplier_langsung';
}

function normalizeStatus(raw: string): PrincipalStatus {
  return normalizePrincipalStatus(raw);
}

export function parseMitraImportFile(
  fileName: string,
  content: string,
  actorName: string,
): { ok: true; principals: PrincipalRecord[] } | { ok: false; message: string } {
  const extracted = extractRawObjects(fileName, content);
  if (!extracted.ok) return extracted;

  const principals: PrincipalRecord[] = [];

  for (const obj of extracted.objects) {
    const namaPrincipal = pickField(obj, [
      'namaPrincipal',
      'namaMitra',
      'nama',
      'name',
      'perusahaan',
    ]);
    if (namaPrincipal.length < 2) continue;

    const kategoriUtama =
      pickField(obj, ['kategoriUtama', 'industri', 'kategori', 'produk']) ||
      'Produk & Layanan Umum';
    const nestedAlamat =
      obj.alamatLengkap && typeof obj.alamatLengkap === 'object'
        ? (obj.alamatLengkap as Partial<AlamatHirarki>)
        : null;
    const rawAlamatHirarki: Partial<AlamatHirarki> = {
      provinsiId: nestedAlamat?.provinsiId ?? '',
      provinsi: nestedAlamat?.provinsi || pickField(obj, ['provinsi', 'province']),
      kotaKabId: nestedAlamat?.kotaKabId ?? '',
      kotaKab:
        nestedAlamat?.kotaKab ||
        pickField(obj, ['kotaKab', 'kotaKabupaten', 'kabupaten', 'regency']),
      kecamatanId: nestedAlamat?.kecamatanId ?? '',
      kecamatan: nestedAlamat?.kecamatan || pickField(obj, ['kecamatan', 'district']),
      desaKelurahanId: nestedAlamat?.desaKelurahanId ?? '',
      desaKelurahan:
        nestedAlamat?.desaKelurahan ||
        pickField(obj, ['desaKelurahan', 'desa', 'kelurahan', 'village']),
      detailJalan:
        nestedAlamat?.detailJalan ||
        pickField(obj, ['detailAlamat', 'detailJalan', 'jalan', 'street']),
      rt: nestedAlamat?.rt || pickField(obj, ['rt']),
      rw: nestedAlamat?.rw || pickField(obj, ['rw']),
      kodePos: nestedAlamat?.kodePos || pickField(obj, ['kodePos', 'postalCode']),
    };
    const alamatLengkap = hasAnyAlamatHirarki(rawAlamatHirarki)
      ? normalizeAlamatHirarki(rawAlamatHirarki)
      : undefined;

    const kotaNegara =
      pickField(obj, ['kotaNegara', 'kota', 'city', 'lokasi']) ||
      alamatLengkap?.kotaKab ||
      'Jakarta';
    const tierKemitraan = normalizeTier(
      pickField(obj, ['tierKemitraan', 'tier', 'jenis']),
    );
    const statusKerjasama = normalizeStatus(
      pickField(obj, ['statusKerjasama', 'status']),
    );
    const namaPic = pickField(obj, ['namaPic', 'pic']) || 'Tim Kemitraan';
    const jabatanPic = pickField(obj, ['jabatanPic', 'jabatan']) || 'Account Manager';
    const kontak = pickField(obj, ['kontak', 'contact', 'telepon', 'email']) || '-';
    const website = pickField(obj, ['website', 'url', 'portal']);
    const catatanUmum = pickField(obj, ['catatanUmum', 'catatan', 'notes']);

    const rawLat = pickField(obj, ['latitude', 'lat']);
    const rawLng = pickField(obj, ['longitude', 'lng', 'lon']);
    const latRaw = rawLat !== '' ? Number(rawLat) : Number.NaN;
    const lngRaw = rawLng !== '' ? Number(rawLng) : Number.NaN;
    const hasCoords = isValidLatitudeLongitude(latRaw, lngRaw);

    const res = createPrincipalRecord({
      namaPrincipal,
      kategoriUtama,
      tierKemitraan,
      statusKerjasama,
      kotaNegara,
      ...(alamatLengkap ? { alamatLengkap } : {}),
      ...(hasCoords ? { latitude: latRaw, longitude: lngRaw } : {}),
      website,
      namaPic,
      jabatanPic,
      kontak: kontak.length >= 4 ? kontak : 'Belum diisi',
      catatanUmum,
      createdByNama: actorName || 'Tim Internal',
    });

    if (res.ok) {
      principals.push(res.record);
    }
  }

  if (principals.length === 0) {
    return {
      ok: false,
      message: 'Tidak ada data mitra valid yang ditemukan pada berkas.',
    };
  }

  return { ok: true, principals };
}
