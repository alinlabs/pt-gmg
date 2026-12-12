import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINT_PELANGGAN_SEED } from '@/data/pelanggan-seed';
import { requireAdminLoader } from '@/lib/keamanan/admin-route-guard';
import {
  ADMIN_SESSION_COOKIE_NAME,
  resetAdminAuthStoreForTest,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';
import { clearAuditLogsForTest } from '@/services/audit-log';
import {
  PELANGGAN_PROJECT_COLUMNS,
  buildPelangganCsv,
  computePelangganSummary,
  createPelangganRecord,
  filterPelangganRecords,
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
  assert.equal(rejectedDeal.record.projects.crm.riwayat[1]?.status, 'ditawarkan');

  // Edit profil tetap menjaga status & riwayat project
  const updatedProfile = updatePelangganProfile(rejectedDeal.record, {
    namaPelanggan: 'PT Maju Bersama Tbk',
    industriPerusahaan: 'Manufaktur Komponen',
    kontak: '0813-2200-3300',
    namaPic: 'Dedi Kurniawan',
    jabatanPic: 'VP Procurement',
  });
  assert.equal(updatedProfile.ok, true);
  if (updatedProfile.ok) {
    assert.equal(updatedProfile.record.projects.crm.riwayat.length, 2);
  }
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
