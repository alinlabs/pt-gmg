import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINT_PELANGGAN_SEED } from '@/data/pelanggan-seed';
import { requireAdminLoader } from '@/lib/keamanan/admin-route-guard';
import { installAdminFetchAuthBridge } from '@/lib/keamanan/admin-session-client';
import {
  ADMIN_SESSION_COOKIE_NAME,
  resetAdminAuthStoreForTest,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';
import { clearAuditLogsForTest } from '@/services/audit-log';
import {
  PELANGGAN_PROJECT_COLUMNS,
  buildPelangganAllProductHistory,
  buildPelangganCsv,
  computePelangganSummary,
  computePelangganTotalHistoryCount,
  createPelangganRecord,
  filterPelangganRecords,
  findMatchingPelangganRecord,
  normalizePelangganRecord,
  updatePelangganProfile,
  updatePelangganProjectProgress,
} from '@/services/pelanggan-logic';

function resetAuthStores() {
  resetAdminAuthStoreForTest();
  clearAuditLogsForTest();
}

test('createPelangganRecord menolak data tidak lengkap dan menyiapkan 6 kolom project saat valid', () => {
  const invalid = createPelangganRecord({
    namaPelanggan: 'A',
    industriPerusahaan: 'Logistik',
    kontak: '08123456',
    namaPic: 'Budi',
    jabatanPic: 'Manager',
    createdByNama: 'Admin',
  });
  assert.equal(invalid.ok, false);

  const created = createPelangganRecord({
    namaPelanggan: 'PT Solusi Nusantara',
    industriPerusahaan: 'Logistik & Distribusi',
    kontak: '0812-8899-1122',
    namaPic: 'Rina Marlina',
    jabatanPic: 'IT Manager',
    catatanUmum: 'Prospek multi-divisi',
    createdByNama: 'Harry Manaek Gultom',
  });

  assert.equal(created.ok, true);
  if (!created.ok) return;

  for (const col of PELANGGAN_PROJECT_COLUMNS) {
    assert.equal(created.record.projects[col.key].status, 'belum');
    assert.equal(created.record.projects[col.key].detailProgress, '');
    assert.equal(created.record.projects[col.key].riwayat.length, 0);
  }
});

test('updatePelangganProjectProgress mewajibkan detail progress saat status bukan belum & mencatat riwayat kronologis', () => {
  const created = createPelangganRecord({
    namaPelanggan: 'PT Maju Bersama',
    industriPerusahaan: 'Manufaktur',
    kontak: '0813-2200-3300',
    namaPic: 'Dedi Kurniawan',
    jabatanPic: 'Procurement Lead',
    createdByNama: 'Admin GMG',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // Menolak jika detail kosong / terlalu singkat
  const rejectedEmpty = updatePelangganProjectProgress(created.record, {
    projectKey: 'crm',
    status: 'ditawarkan',
    detailProgress: 'ok',
    updatedByNama: 'Admin GMG',
  });
  assert.equal(rejectedEmpty.ok, false);

  // Berhasil saat detail diisi lengkap -> mencatat riwayat
  const offered = updatePelangganProjectProgress(created.record, {
    projectKey: 'crm',
    status: 'ditawarkan',
    detailProgress: 'Proposal sistem CRM & demo telah dikirimkan via email ke Pak Dedi.',
    estimasiNilaiRp: 45_000_000,
    updatedByNama: 'Admin GMG',
    updatedAtIso: '2026-12-10T09:00:00.000Z',
  });
  assert.equal(offered.ok, true);
  if (!offered.ok) return;

  assert.equal(offered.record.projects.crm.status, 'ditawarkan');
  assert.equal(offered.record.projects.crm.estimasiNilaiRp, 45_000_000);
  assert.equal(offered.record.projects.crm.riwayat.length, 1);

  // Update berikutnya ke ditolak -> riwayat bertambah di urutan teratas
  const rejectedDeal = updatePelangganProjectProgress(offered.record, {
    projectKey: 'crm',
    status: 'ditolak',
    detailProgress: 'Klien menunda implementasi CRM ke semester 2 tahun depan karena fokus ERP.',
    updatedByNama: 'Admin GMG',
    updatedAtIso: '2026-12-11T10:30:00.000Z',
  });
  assert.equal(rejectedDeal.ok, true);
  if (!rejectedDeal.ok) return;

  assert.equal(rejectedDeal.record.projects.crm.status, 'ditolak');
  assert.equal(rejectedDeal.record.projects.crm.riwayat.length, 2);
  assert.equal(rejectedDeal.record.projects.crm.riwayat[0]?.status, 'ditolak');
  assert.equal(rejectedDeal.record.projects.crm.riwayat[0]?.previousStatus, 'ditawarkan');
  assert.equal(rejectedDeal.record.projects.crm.riwayat[1]?.status, 'ditawarkan');
  assert.equal(rejectedDeal.record.projects.crm.riwayat[1]?.previousStatus, 'belum');

  // Follow-up dengan status yang sama juga tetap menambah record history baru (tidak menimpa catatan lama)
  const followUpSameStatus = updatePelangganProjectProgress(rejectedDeal.record, {
    projectKey: 'crm',
    status: 'ditolak',
    detailProgress: 'Follow-up Q2 dikirim ulang ringkasan fitur modul CRM ringan.',
    updatedByNama: 'Rina Sales',
    updatedAtIso: '2026-12-12T11:00:00.000Z',
  });
  assert.equal(followUpSameStatus.ok, true);
  if (!followUpSameStatus.ok) return;
  assert.equal(followUpSameStatus.record.projects.crm.riwayat.length, 3);
  assert.equal(followUpSameStatus.record.projects.crm.riwayat[0]?.previousStatus, 'ditolak');
  assert.equal(followUpSameStatus.record.projects.crm.riwayat[0]?.olehNama, 'Rina Sales');

  // Edit profil tetap menjaga status & seluruh 3 riwayat project
  const updatedProfile = updatePelangganProfile(followUpSameStatus.record, {
    namaPelanggan: 'PT Maju Bersama Tbk',
    industriPerusahaan: 'Manufaktur Komponen',
    kontak: '0813-2200-3300',
    namaPic: 'Dedi Kurniawan',
    jabatanPic: 'VP Procurement',
  });
  assert.equal(updatedProfile.ok, true);
  if (updatedProfile.ok) {
    assert.equal(updatedProfile.record.projects.crm.riwayat.length, 3);
  }
});

test('normalizePelangganRecord, buildPelangganAllProductHistory, dan findMatchingPelangganRecord bekerja konsisten', () => {
  const created = createPelangganRecord({
    namaPelanggan: 'PT Harapan Baru Logistik',
    industriPerusahaan: 'Logistik',
    kontak: '0812-0001-0002',
    namaPic: 'Sari',
    jabatanPic: 'Manager',
    createdByNama: 'Admin',
    createdAtIso: '2026-12-01T08:00:00.000Z',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // Simulasikan data lama yang punya status/detail tetapi array riwayat belum terisi
  const legacyRecord = {
    ...created.record,
    projects: {
      ...created.record.projects,
      finance: {
        ...created.record.projects.finance,
        status: 'proses' as const,
        detailProgress: 'Evaluasi faktur pajak modul finance berjalan.',
        riwayat: [],
      },
    },
  };

  const normalized = normalizePelangganRecord(legacyRecord);
  assert.equal(normalized.projects.finance.riwayat.length, 1);
  assert.equal(normalized.projects.finance.riwayat[0]?.status, 'proses');

  const withItUpdate = updatePelangganProjectProgress(normalized, {
    projectKey: 'it_produk',
    status: 'ditawarkan',
    detailProgress: 'Quotation 10 laptop operasional dikirim ke tim pengadaan.',
    estimasiNilaiRp: 120_000_000,
    updatedByNama: 'Harry',
    updatedAtIso: '2026-12-13T08:00:00.000Z',
  });
  assert.equal(withItUpdate.ok, true);
  if (!withItUpdate.ok) return;

  assert.equal(computePelangganTotalHistoryCount(withItUpdate.record), 2);
  const allTimeline = buildPelangganAllProductHistory(withItUpdate.record);
  assert.equal(allTimeline.length, 2);
  assert.equal(allTimeline[0]?.projectKey, 'it_produk');
  assert.equal(allTimeline[1]?.projectKey, 'finance');

  // Pencarian bisa menemukan teks yang tersimpan di riwayat lama meskipun status terakhir berubah
  const filteredByLegacyNote = filterPelangganRecords([withItUpdate.record], {
    q: 'faktur pajak modul finance',
  });
  assert.equal(filteredByLegacyNote.length, 1);

  const matched = findMatchingPelangganRecord(
    BLUEPRINT_PELANGGAN_SEED,
    'Kopi Ruang & Kuliner Group (Flagship BSD)',
  );
  assert.ok(matched);
  assert.equal(matched?.id, 'plg-seed-kopi-ruang');
});

test('computePelangganSummary, filterPelangganRecords, dan buildPelangganCsv bekerja akurat pada data seed', () => {
  const summary = computePelangganSummary(BLUEPRINT_PELANGGAN_SEED);
  assert.equal(summary.totalPelanggan, 5);
  assert.ok(summary.ditawarkan > 0);
  assert.ok(summary.proses > 0);
  assert.ok(summary.disetujui > 0);
  assert.ok(summary.ditolak > 0);
  assert.ok(summary.totalEstimasiDealRp > 0);

  const filteredDealCetakan = filterPelangganRecords(BLUEPRINT_PELANGGAN_SEED, {
    projectKey: 'cetakan',
    projectStatus: 'disetujui',
  });
  assert.ok(filteredDealCetakan.length >= 2);
  assert.ok(
    filteredDealCetakan.every((r) => r.projects.cetakan.status === 'disetujui'),
  );

  const filteredSearch = filterPelangganRecords(BLUEPRINT_PELANGGAN_SEED, {
    q: 'dr. Amelia',
  });
  assert.equal(filteredSearch.length, 1);
  assert.equal(
    filteredSearch[0]?.namaPelanggan,
    'Jaringan Klinik Medika Sentosa',
  );

  const csv = buildPelangganCsv(BLUEPRINT_PELANGGAN_SEED);
  assert.match(csv, /^Nama Pelanggan,Industri Perusahaan,Kontak,Nama PIC,Jabatan PIC,/);
  assert.match(csv, /CRM \(Status\),CRM \(Detail Progress\)/);
  assert.match(csv, /Printing Mesin \(Status\),Printing Mesin \(Detail Progress\)/);
});

test('requireAdminLoader tanpa bypass tetap mengarahkan ke /admin/login, dan ?bypass=true membuat sesi super_admin otomatis', () => {
  resetAuthStores();
  const prevDisable = process.env.DISABLE_ADMIN_BYPASS;
  delete process.env.DISABLE_ADMIN_BYPASS;

  try {
    // Tanpa cookie dan tanpa bypass -> redirect ke /admin/login
    let thrownRegular: unknown = null;
    try {
      requireAdminLoader(
        new Request('http://localhost:3000/admin'),
        'dashboard:view',
      );
    } catch (err) {
      thrownRegular = err;
    }
    assert.ok(thrownRegular instanceof Response);
    assert.equal(thrownRegular.status, 302);
    assert.equal(thrownRegular.headers.get('location'), '/admin/login');

    // Dengan ?bypass=true -> mengeluarkan cookie sesi HttpOnly & redirect bersih ke /admin
    let thrownBypass: unknown = null;
    try {
      requireAdminLoader(
        new Request('http://localhost:3000/admin?bypass=true'),
        'dashboard:view',
      );
    } catch (err) {
      thrownBypass = err;
    }
    assert.ok(thrownBypass instanceof Response);
    assert.equal(thrownBypass.status, 302);
    assert.equal(thrownBypass.headers.get('location'), '/admin');

    const setCookie = thrownBypass.headers.get('set-cookie') ?? '';
    assert.ok(setCookie.includes(`${ADMIN_SESSION_COOKIE_NAME}=`));

    const cookiePair = setCookie.split(';')[0] ?? '';
    const session = verifyAdminSessionFromRequest(
      new Request('http://localhost:3000/admin/pelanggan', {
        headers: { cookie: cookiePair },
      }),
    );
    assert.ok(session);
    assert.equal(session.user.role, 'super_admin');
    assert.equal(session.user.aktif, true);

    // Browser headless (Playwright / HeadlessChrome) tetap diperlakukan sebagai browser biasa untuk ?bypass=true
    let thrownHeadless: unknown = null;
    try {
      requireAdminLoader(
        new Request('http://localhost:3000/admin?bypass=true', {
          headers: {
            'user-agent':
              'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/130.0.0.0 Safari/537.36',
          },
        }),
        'dashboard:view',
      );
    } catch (err) {
      thrownHeadless = err;
    }
    assert.ok(thrownHeadless instanceof Response);
    assert.equal(thrownHeadless.status, 302);
    assert.equal(thrownHeadless.headers.get('location'), '/admin');
    assert.ok(
      (thrownHeadless.headers.get('set-cookie') ?? '').includes(
        `${ADMIN_SESSION_COOKIE_NAME}=`,
      ),
    );

    // Jika link preview bot (WhatsApp/Telegram) mengakses /admin/pelanggan?bypass=true ->
    // tidak mengeluarkan cookie sesi, melainkan mengarahkan ke /admin/login?bypass=true&target=... untuk merender metatag bypass
    let thrownBotBypass: unknown = null;
    try {
      requireAdminLoader(
        new Request('http://localhost:3000/admin/pelanggan?bypass=true', {
          headers: { 'user-agent': 'WhatsApp/2.23.20.76 A' },
        }),
        'operations:read',
      );
    } catch (err) {
      thrownBotBypass = err;
    }
    assert.ok(thrownBotBypass instanceof Response);
    assert.equal(thrownBotBypass.status, 302);
    assert.equal(
      thrownBotBypass.headers.get('location'),
      '/admin/login?bypass=true&target=%2Fadmin%2Fpelanggan',
    );
    assert.equal(thrownBotBypass.headers.get('set-cookie'), null);

    // Jika DISABLE_ADMIN_BYPASS=true -> ?bypass=true tetap ditolak ke /admin/login
    process.env.DISABLE_ADMIN_BYPASS = 'true';
    let thrownDisabled: unknown = null;
    try {
      requireAdminLoader(
        new Request('http://localhost:3000/admin?bypass=true'),
        'dashboard:view',
      );
    } catch (err) {
      thrownDisabled = err;
    }
    assert.ok(thrownDisabled instanceof Response);
    assert.equal(thrownDisabled.status, 302);
    assert.equal(thrownDisabled.headers.get('location'), '/admin/login');
  } finally {
    if (prevDisable === undefined) {
      delete process.env.DISABLE_ADMIN_BYPASS;
    } else {
      process.env.DISABLE_ADMIN_BYPASS = prevDisable;
    }
  }
});

test('installAdminFetchAuthBridge aman terhadap window.fetch yang hanya memiliki getter', async () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  try {
    let seenHeader: string | null = null;
    const baseFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
      seenHeader = new Headers(init?.headers).get('x-gmg-admin-token');
      return new Response('{}', { status: 200 });
    };

    const store = new Map<string, string>();
    store.set('gmg_admin_session_token', 'tok_test_getter');

    // Kasus 1: getter-only namun configurable: true
    const mockWinConfigurable: Record<string, unknown> = {
      location: { origin: 'https://example.test' },
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    };
    Object.defineProperty(mockWinConfigurable, 'fetch', {
      get: () => baseFetch,
      configurable: true,
    });
    (globalThis as { window?: unknown }).window = mockWinConfigurable;

    assert.doesNotThrow(() => installAdminFetchAuthBridge());
    assert.equal(mockWinConfigurable.__gmgAdminFetchPatched, true);
    await (mockWinConfigurable.fetch as typeof fetch)('/api/admin/session');
    assert.equal(seenHeader, 'tok_test_getter');

    // Kasus 2: getter-only dan configurable: false (terkunci oleh host/proxy)
    const mockWinLocked: Record<string, unknown> = {
      location: { origin: 'https://example.test' },
      sessionStorage: mockWinConfigurable.sessionStorage,
    };
    Object.defineProperty(mockWinLocked, 'fetch', {
      get: () => baseFetch,
      configurable: false,
    });
    (globalThis as { window?: unknown }).window = mockWinLocked;

    assert.doesNotThrow(() => installAdminFetchAuthBridge());
    assert.equal(mockWinLocked.__gmgAdminFetchPatched, true);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
