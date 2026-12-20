import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  DEFAULT_GDRIVE_VIEW_PREFS,
  formatFilenameKeepExtension,
  getDocumentDisplayName,
  getSafePreviewSpec,
  groupDocsByFolder,
  isImageDocument,
  isPdfDocument,
  parseGdriveViewPrefs,
  resolveGdriveThumbnailUrl,
  sanitizeGoogleThumbnailUrl,
  splitFilenameExtension,
} from '@/lib/utilitas/dokumen-view';
import { buildGoogleThumbnailUrl } from '@/lib/utilitas/google-workspace';
import type { DokumenFilingRecord } from '@/types/blueprint';

function makeDoc(
  overrides: Partial<DokumenFilingRecord> = {},
): DokumenFilingRecord {
  return {
    id: 'doc_test_1',
    judul: 'Dokumen Uji',
    kategoriRak: 'Umum',
    nomorDokumen: '-',
    tanggalDokumen: '2026-12-19',
    divisi: 'korporat',
    ringkasan: '',
    namaFile: 'dokumen-uji.pdf',
    ukuranByte: 12345,
    mimeType: 'application/pdf',
    mediaId: null,
    urlBerkas: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
    statusFiling: 'aktif',
    diarsipOlehNama: 'Harry',
    tipe: 'file',
    googleFileId: '1AbCdEfGhIjKlMnOpQr',
    googleEmbedUrl:
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/preview',
    sumber: 'google_apps_script',
    createdAtIso: '2026-12-19T00:00:00.000Z',
    updatedAtIso: '2026-12-19T00:00:00.000Z',
    ...overrides,
  };
}

test('splitFilenameExtension dan formatFilenameKeepExtension selalu mempertahankan ekstensi', () => {
  assert.deepEqual(splitFilenameExtension('Laporan Keuangan 2026.pdf'), {
    base: 'Laporan Keuangan 2026',
    ext: '.pdf',
  });
  assert.deepEqual(splitFilenameExtension('archive.tar.gz'), {
    base: 'archive',
    ext: '.tar.gz',
  });
  assert.deepEqual(splitFilenameExtension('.env'), {
    base: '.env',
    ext: '',
  });
  assert.deepEqual(splitFilenameExtension('Tanpa Ekstensi'), {
    base: 'Tanpa Ekstensi',
    ext: '',
  });

  const shortened = formatFilenameKeepExtension(
    'Laporan Keuangan Tahunan Konsolidasi PT GMG 2026 Final.pdf',
    28,
  );
  assert.ok(shortened.endsWith('.pdf'), `Harus diakhiri .pdf, dapat: ${shortened}`);
  assert.ok(shortened.includes('...'), `Harus mengandung ..., dapat: ${shortened}`);
  assert.ok(shortened.length <= 28, `Panjang tidak boleh melebihi batas: ${shortened.length}`);

  assert.equal(formatFilenameKeepExtension('pendek.pdf', 28), 'pendek.pdf');
});

test('getDocumentDisplayName menjaga ekstensi file dari namaFile saat judul tidak memilikinya', () => {
  assert.equal(
    getDocumentDisplayName(
      makeDoc({ judul: 'Laporan Q4 2026', namaFile: 'Laporan Q4 2026.pdf', tipe: 'file' }),
    ),
    'Laporan Q4 2026.pdf',
  );
  assert.equal(
    getDocumentDisplayName(
      makeDoc({ judul: 'Sudah Ada.xlsx', namaFile: 'lain.pdf', tipe: 'file' }),
    ),
    'Sudah Ada.xlsx',
  );
  assert.equal(
    getDocumentDisplayName(
      makeDoc({ judul: 'Rencana Kerja', namaFile: null, tipe: 'docs' }),
    ),
    'Rencana Kerja',
  );
});

test('parseGdriveViewPrefs memvalidasi mode (semua/folder) dan tata letak (grid/list) dengan default aman', () => {
  assert.deepEqual(parseGdriveViewPrefs(null), DEFAULT_GDRIVE_VIEW_PREFS);
  assert.deepEqual(parseGdriveViewPrefs('{invalid'), DEFAULT_GDRIVE_VIEW_PREFS);
  assert.deepEqual(
    parseGdriveViewPrefs(JSON.stringify({ mode: 'folder', layout: 'list' })),
    { mode: 'folder', layout: 'list' },
  );
  assert.deepEqual(
    parseGdriveViewPrefs({ mode: 'asing', layout: 'list' }),
    { mode: 'semua', layout: 'list' },
  );
});

test('buildGoogleThumbnailUrl dan resolveGdriveThumbnailUrl hanya mengizinkan host Google HTTPS aman', () => {
  const thumb = buildGoogleThumbnailUrl('1AbCdEfGhIjKlMnOpQr', 600);
  assert.equal(
    thumb,
    'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOpQr&sz=w600',
  );
  assert.equal(buildGoogleThumbnailUrl('pendek', 600), '');
  assert.equal(sanitizeGoogleThumbnailUrl('http://drive.google.com/thumbnail?id=1'), null);
  assert.equal(sanitizeGoogleThumbnailUrl('https://evil.example/x.png'), null);
  assert.equal(
    resolveGdriveThumbnailUrl(makeDoc({ thumbnailUrl: null })),
    thumb,
  );
  assert.equal(
    resolveGdriveThumbnailUrl(
      makeDoc({
        thumbnailUrl: 'https://lh3.googleusercontent.com/d/1AbCdEfGhIjKlMnOpQr=s600',
      }),
    ),
    'https://lh3.googleusercontent.com/d/1AbCdEfGhIjKlMnOpQr=s600',
  );
});

test('isImageDocument, isPdfDocument, groupDocsByFolder, dan getSafePreviewSpec bekerja akurat', () => {
  const imgDoc = makeDoc({
    id: 'img1',
    judul: 'Foto Proyek',
    namaFile: 'foto-proyek.png',
    mimeType: 'image/png',
    kategoriRak: 'Proyek',
  });
  const pdfDoc = makeDoc({
    id: 'pdf1',
    judul: 'Kontrak.pdf',
    namaFile: 'Kontrak.pdf',
    mimeType: 'application/pdf',
    kategoriRak: 'Legalitas',
  });
  const sheetDoc = makeDoc({
    id: 'sh1',
    judul: 'RAB 2026',
    tipe: 'sheets',
    googleFileId: '2BcDeFgHiJkLmNoPqRs',
    kategoriRak: 'Legalitas',
  });

  assert.equal(isImageDocument(imgDoc), true);
  assert.equal(isPdfDocument(pdfDoc), true);
  assert.equal(isImageDocument(sheetDoc), false);

  const grouped = groupDocsByFolder([imgDoc, pdfDoc, sheetDoc], ['Arsip Lama']);
  assert.deepEqual(
    grouped.map((g) => ({ name: g.name, count: g.count })),
    [
      { name: 'Arsip Lama', count: 0 },
      { name: 'Legalitas', count: 2 },
      { name: 'Proyek', count: 1 },
    ],
  );

  const imgSpec = getSafePreviewSpec(imgDoc);
  assert.equal(imgSpec.mode, 'image');
  assert.match(imgSpec.src ?? '', /drive\.google\.com\/thumbnail/);
  assert.match(imgSpec.iframeFallbackSrc ?? '', /drive\.google\.com\/file\/d\/.*\/preview/);

  const pdfSpec = getSafePreviewSpec(pdfDoc);
  assert.equal(pdfSpec.mode, 'iframe');
  assert.match(pdfSpec.src ?? '', /drive\.google\.com\/file\/d\/.*\/preview/);

  const localDocs = makeDoc({
    id: 'ld1',
    tipe: 'docs',
    googleFileId: null,
    googleEmbedUrl: null,
    urlBerkas: null,
  });
  assert.equal(getSafePreviewSpec(localDocs).mode, 'workspace');
});

test('struktur halaman G-Drive memenuhi persyaratan thumbnail, setting kiri search, tanpa sync, tanpa nama pengunggah, dan pratinjau in-app', () => {
  const pageSrc = fs.readFileSync('src/pages/admin/dokumen/route.tsx', 'utf8');
  assert.doesNotMatch(pageSrc, /btn-sinkron-gdrive/, 'Tombol Sinkronkan harus dihapus');
  assert.doesNotMatch(pageSrc, /Sinkronkan/, 'Label Sinkronkan tidak boleh muncul');
  assert.doesNotMatch(
    pageSrc,
    /\{doc\.diarsipOlehNama\}/,
    'Nama akun pengunggah tidak boleh ditampilkan di card/list',
  );
  assert.match(pageSrc, /headerBeforeSearch=\{[\s\S]*?<DokumenViewMenu/);
  assert.match(pageSrc, /onBack=\{insideFolder \? \(\) => setActiveFolder\(null\) : undefined\}/);
  assert.match(pageSrc, /<DokumenThumbnail/);
  assert.match(pageSrc, /<DokumenFilename/);
  assert.match(pageSrc, /<DokumenPreviewModal/);

  const menuSrc = fs.readFileSync(
    'src/pages/admin/dokumen/components/dokumen-view-menu.tsx',
    'utf8',
  );
  assert.match(menuSrc, /w-max/);

  const adminLayoutSrc = fs.readFileSync(
    'src/components/layout/admin-layout.tsx',
    'utf8',
  );
  assert.match(
    adminLayoutSrc,
    /\{activeHeaderBeforeSearch\}\s*\{activeHeaderSearch && \(/,
    'headerBeforeSearch harus berada tepat di kiri tombol Search',
  );

  const detailSrc = fs.readFileSync(
    'src/pages/admin/dokumen/detail/route.tsx',
    'utf8',
  );
  assert.match(detailSrc, /: 'file';/, 'Detail route harus mendukung embed iframe untuk file biasa');

  const gsSrc = fs.readFileSync('public/code/google.gs', 'utf8');
  assert.match(gsSrc, /thumbnailUrl:/);

  const apiSrc = fs.readFileSync(
    'src/pages/api/admin/gdrive-apps-script/route.ts',
    'utf8',
  );
  assert.match(apiSrc, /thumbnailUrl:/);
});

test('modal konfirmasi hapus memakai tombol danger merah teks putih selebar penuh tanpa tombol Batal dan tetap ada ikon X', () => {
  const tokensSrc = fs.readFileSync('src/styles/tokens.css', 'utf8');
  assert.equal(
    (tokensSrc.match(/--warna-danger-bg:\s*#dc2626;/g) ?? []).length,
    2,
    'Token merah danger wajib ada di tema terang dan gelap',
  );
  assert.equal(
    (tokensSrc.match(/--warna-danger-teks-atas:\s*#ffffff;/g) ?? []).length,
    2,
    'Teks tombol danger wajib putih di tema terang dan gelap',
  );

  const buttonSrc = fs.readFileSync('src/components/ui/button.tsx', 'utf8');
  assert.match(buttonSrc, /danger:/);
  assert.match(buttonSrc, /var\(--warna-danger-bg\)/);
  assert.match(buttonSrc, /var\(--warna-danger-teks-atas\)/);

  const modalSrc = fs.readFileSync('src/components/ui/modal.tsx', 'utf8');
  assert.match(modalSrc, /showCloseButton = true/);
  assert.match(modalSrc, /closeOnBackdrop = true/);

  const files = [
    'src/pages/admin/dokumen/route.tsx',
    'src/pages/admin/dokumen/detail/route.tsx',
    'src/pages/admin/catatan/route.tsx',
    'src/pages/admin/catatan/detail/route.tsx',
    'src/pages/admin/milestone/route.tsx',
    'src/pages/admin/keuangan/route.tsx',
    'src/pages/admin/berita/route.tsx',
    'src/pages/admin/portofolio/route.tsx',
    'src/pages/admin/database/route.tsx',
    'src/pages/admin/database/components/principal-tab.tsx',
    'src/pages/admin/database/components/klien-services-section.tsx',
    'src/pages/admin/database/klien/detail/route.tsx',
    'src/pages/admin/database/mitra/detail/route.tsx',
  ];

  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    const matches = [...src.matchAll(/<Modal[\s\S]*?<\/Modal>/g)];
    const deleteModals = matches.filter((m) => m[0].includes('Ya, Hapus'));
    assert.ok(deleteModals.length >= 1, `${file} harus memuat modal Ya, Hapus`);
    for (const dm of deleteModals) {
      const block = dm[0];
      assert.doesNotMatch(
        block,
        />\s*Batal\s*</,
        `Modal hapus di ${file} tidak boleh memiliki tombol Batal`,
      );
      assert.match(
        block,
        /variant="danger"/,
        `Modal hapus di ${file} wajib memakai variant="danger"`,
      );
      assert.match(
        block,
        /className="w-full"/,
        `Modal hapus di ${file} wajib full-width`,
      );
    }
  }
});
