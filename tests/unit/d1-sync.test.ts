import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import {
  buildVersionMapFromRaw,
  coalesceMutationQueue,
  findStaleModules,
  mergeDeltaRecords,
  parseValidSyncModulesParam,
  shouldCheckRemoteVersions,
} from '../../src/lib/cloudflare/d1-sync';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (location: string) => {
    exec: (sql: string) => void;
    prepare: (sql: string) => {
      all: (...params: unknown[]) => Record<string, unknown>[];
      get: (...params: unknown[]) => Record<string, unknown> | undefined;
      run: (...params: unknown[]) => { changes: number };
    };
    close: () => void;
  };
};

test('buildVersionMapFromRaw menerima versi angka/string serta diperbarui_terakhir', () => {
  const map = buildVersionMapFromRaw({
    catatan: { versi: 4, jumlah: 12, diperbarui_terakhir: '2026-12-19T01:00:00.000Z' },
    keuangan: { versi: 'v9', jumlah: 5, diperbarui_pada: '2026-12-19T02:00:00.000Z' },
    invalid_mod: { versi: '1', jumlah: 1 },
  });

  assert.equal(map.catatan?.versi, '4');
  assert.equal(map.catatan?.diperbaruiPada, '2026-12-19T01:00:00.000Z');
  assert.equal(map.catatan?.jumlah, 12);
  assert.equal(map.keuangan?.versi, 'v9');
  assert.equal((map as Record<string, unknown>).invalid_mod, undefined);
});

test('findStaleModules mendeteksi hanya modul yang versinya berbeda atau belum pernah dimuat', () => {
  const remote = buildVersionMapFromRaw({
    catatan: { versi: '2', jumlah: 3, diperbarui_terakhir: '2026-12-19T01:00:00.000Z' },
    keuangan: { versi: '5', jumlah: 8, diperbarui_terakhir: '2026-12-19T02:00:00.000Z' },
    mitra: { versi: '1', jumlah: 2, diperbarui_terakhir: '2026-12-19T00:00:00.000Z' },
  });
  const stale = findStaleModules(remote, {
    catatan: '2',
    keuangan: '4',
    mitra: null,
  });
  assert.deepEqual(stale, ['keuangan', 'mitra']);
});

test('shouldCheckRemoteVersions hemat kuota saat tab tersembunyi/offline/belum lewat interval', () => {
  assert.equal(
    shouldCheckRemoteVersions({ lastCheckedAtMs: 0, nowMs: 1000, isOnline: false }),
    false,
  );
  assert.equal(
    shouldCheckRemoteVersions({ lastCheckedAtMs: 1000, nowMs: 2000, isDocumentVisible: false }),
    false,
  );
  assert.equal(
    shouldCheckRemoteVersions({ lastCheckedAtMs: 1000, nowMs: 5000, minIntervalMs: 15_000 }),
    false,
  );
  assert.equal(
    shouldCheckRemoteVersions({ lastCheckedAtMs: 1000, nowMs: 20_000, minIntervalMs: 15_000 }),
    true,
  );
});

test('coalesceMutationQueue menggabungkan mutasi berurutan untuk record yang sama', () => {
  const coalesced = coalesceMutationQueue([
    {
      id: '1',
      modul: 'catatan',
      aksi: 'upsert',
      recordId: 'c1',
      payload: { judul: 'Draft 1', isi: 'A' },
      dibuatPadaIso: '2026-12-19T01:00:00Z',
    },
    {
      id: '2',
      modul: 'catatan',
      aksi: 'upsert',
      recordId: 'c1',
      payload: { judul: 'Draft 2', isi: 'B' },
      dibuatPadaIso: '2026-12-19T01:00:01Z',
    },
    {
      id: '3',
      modul: 'keuangan',
      aksi: 'upsert',
      recordId: 'k1',
      payload: { deskripsi: 'Beli ATK', nominal_rp: 50000 },
      dibuatPadaIso: '2026-12-19T01:00:02Z',
    },
  ]);

  assert.equal(coalesced.length, 2);
  const catatanOp = coalesced.find((op) => op.recordId === 'c1');
  assert.equal(catatanOp?.payload?.judul, 'Draft 2');
});

test('mergeDeltaRecords dan parseValidSyncModulesParam bekerja akurat', () => {
  const merged = mergeDeltaRecords(
    [
      { id: '1', nama: 'Lama 1' },
      { id: '2', nama: 'Lama 2' },
    ],
    [
      { id: '2', nama: 'Baru 2' },
      { id: '3', nama: 'Baru 3' },
    ],
  );
  assert.equal(merged.length, 3);
  assert.equal(merged.find((item) => item.id === '2')?.nama, 'Baru 2');

  const valid = parseValidSyncModulesParam('catatan,tidak_valid,keuangan,catatan');
  assert.deepEqual(valid, ['catatan', 'keuangan']);
});

function createD1Shim(sqlite: InstanceType<typeof DatabaseSync>) {
  const makePrepared = (sql: string) => {
    let params: unknown[] = [];
    const stmt = {
      bind(...args: unknown[]) {
        params = args;
        return stmt;
      },
      async first() {
        return sqlite.prepare(sql).get(...params) ?? null;
      },
      async all() {
        return { results: sqlite.prepare(sql).all(...params) };
      },
      async run() {
        const res = sqlite.prepare(sql).run(...params);
        return { success: true, meta: { changes: res.changes } };
      },
    };
    return stmt;
  };
  return {
    prepare: (sql: string) => makePrepared(sql),
    async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
      const results = [];
      for (const s of stmts) {
        results.push(await s.run());
      }
      return results;
    },
  };
}

test('worker.js mendukung ETag/304, /api/sinkron/versi, ?sejak= delta, dan /api/sinkron/batch', async () => {
  const cfDir = path.join(process.cwd(), 'public/code/cloudflare');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(fs.readFileSync(path.join(cfDir, 'schema.sql'), 'utf8'));

    const workerUrl = pathToFileURL(path.join(cfDir, 'worker.js')).href;
    const workerModule = (await import(workerUrl)) as {
      default: { fetch: (req: Request, env: Record<string, unknown>) => Promise<Response> };
    };
    const env = {
      D1: createD1Shim(db),
      'SESSION-SECRET': 'test-secret-gmg-sync',
      ADMIN_BOOTSTRAP_TOKEN: 'boot-token',
    };

    // Bootstrap & login super_admin
    const bootRes = await workerModule.default.fetch(
      new Request('https://worker.test/api/auth/bootstrap', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Bootstrap-Token': 'boot-token',
        },
        body: JSON.stringify({
          email: 'dir@pt-gmg.id',
          nama_lengkap: 'Direktur GMG',
          kata_sandi: 'PasswordKuat123!',
        }),
      }),
      env,
    );
    assert.equal(bootRes.status, 201);

    const loginRes = await workerModule.default.fetch(
      new Request('https://worker.test/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'dir@pt-gmg.id',
          kata_sandi: 'PasswordKuat123!',
        }),
      }),
      env,
    );
    assert.equal(loginRes.status, 200);
    const loginJson = (await loginRes.json()) as { token: string };
    const authHeaders = { Authorization: `Bearer ${loginJson.token}` };

    // 1. Cek versi & ETag -> 304
    const ver1 = await workerModule.default.fetch(
      new Request('https://worker.test/api/sinkron/versi?modul=catatan,keuangan', {
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(ver1.status, 200);
    const verEtag = ver1.headers.get('ETag');
    assert.ok(verEtag, 'ETag wajib dikembalikan pada /api/sinkron/versi');

    const ver304 = await workerModule.default.fetch(
      new Request('https://worker.test/api/sinkron/versi?modul=catatan,keuangan', {
        headers: { ...authHeaders, 'If-None-Match': verEtag },
      }),
      env,
    );
    assert.equal(ver304.status, 304);

    // 2. Push batch atomik catatan + keuangan
    const tBefore = new Date(Date.now() - 5000).toISOString();
    const batchRes = await workerModule.default.fetch(
      new Request('https://worker.test/api/sinkron/batch', {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operasi: [
            {
              modul: 'catatan',
              aksi: 'upsert',
              id: 'cat_batch_1',
              data: { judul: 'Catatan Batch', isi: 'Isi batch optimal', kategori: 'Umum' },
            },
            {
              modul: 'keuangan',
              aksi: 'upsert',
              id: 'keu_batch_1',
              data: {
                deskripsi: 'Biaya Domain',
                nominal_rp: 250000,
                jenis: 'pengeluaran',
                kategori_pos: 'Biaya Kantor & Digital',
              },
            },
          ],
        }),
      }),
      env,
    );
    assert.equal(batchRes.status, 200);
    const batchJson = (await batchRes.json()) as {
      ok: boolean;
      jumlah_sukses: number;
      versi: Record<string, { versi: number }>;
    };
    assert.equal(batchJson.ok, true);
    assert.equal(batchJson.jumlah_sukses, 2);
    assert.ok((batchJson.versi.catatan?.versi ?? 0) >= 2);

    // 3. GET /api/catatan mengembalikan ETag dan If-None-Match -> 304
    const cat1 = await workerModule.default.fetch(
      new Request('https://worker.test/api/catatan', { headers: authHeaders }),
      env,
    );
    assert.equal(cat1.status, 200);
    const catEtag = cat1.headers.get('ETag');
    assert.ok(catEtag);
    const catBody = (await cat1.json()) as { data: Array<{ id: string }>; versi_modul: number };
    assert.equal(catBody.data.length, 1);
    assert.equal(catBody.data[0]?.id, 'cat_batch_1');
    assert.ok(catBody.versi_modul >= 1);

    const cat304 = await workerModule.default.fetch(
      new Request('https://worker.test/api/catatan', {
        headers: { ...authHeaders, 'If-None-Match': catEtag },
      }),
      env,
    );
    assert.equal(cat304.status, 304);

    // 4. Delta sync ?sejak= mengembalikan hanya data terbaru
    const catDeltaHit = await workerModule.default.fetch(
      new Request(`https://worker.test/api/catatan?sejak=${encodeURIComponent(tBefore)}`, {
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(catDeltaHit.status, 200);
    const deltaHitJson = (await catDeltaHit.json()) as { delta: boolean; data: unknown[] };
    assert.equal(deltaHitJson.delta, true);
    assert.equal(deltaHitJson.data.length, 1);

    const tFuture = new Date(Date.now() + 60_000).toISOString();
    const catDeltaEmpty = await workerModule.default.fetch(
      new Request(`https://worker.test/api/catatan?sejak=${encodeURIComponent(tFuture)}`, {
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(catDeltaEmpty.status, 200);
    const deltaEmptyJson = (await catDeltaEmpty.json()) as { delta: boolean; data: unknown[] };
    assert.equal(deltaEmptyJson.delta, true);
    assert.equal(deltaEmptyJson.data.length, 0);
  } finally {
    db.close();
  }
});
