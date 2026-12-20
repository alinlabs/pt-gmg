import {
  buildGoogleEmbedUrl,
  buildGoogleThumbnailUrl,
  validateGoogleWorkspaceEmbedUrl,
} from '@/lib/utilitas/google-workspace';
import type { DokumenFilingRecord } from '@/types/blueprint';

export type GdriveOrganizationMode = 'semua' | 'folder';
export type GdriveLayoutMode = 'grid' | 'list';

export interface GdriveViewPrefs {
  mode: GdriveOrganizationMode;
  layout: GdriveLayoutMode;
}

export const GDRIVE_VIEW_PREFS_STORAGE_KEY = 'gmg_gdrive_view_prefs';

export const DEFAULT_GDRIVE_VIEW_PREFS: GdriveViewPrefs = {
  mode: 'semua',
  layout: 'grid',
};

const KNOWN_COMPOUND_EXTS = new Set([
  '.tar.gz',
  '.tar.bz2',
  '.tar.xz',
  '.tar.zst',
]);

const SAFE_THUMBNAIL_HOSTS = new Set([
  'drive.google.com',
  'lh3.googleusercontent.com',
  'docs.google.com',
]);

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|bmp|svg|avif|heic|heif)$/i;
const PDF_EXT_RE = /\.pdf$/i;

export function parseGdriveViewPrefs(raw: unknown): GdriveViewPrefs {
  if (!raw) return { ...DEFAULT_GDRIVE_VIEW_PREFS };
  let candidate: unknown = raw;
  if (typeof raw === 'string') {
    try {
      candidate = JSON.parse(raw);
    } catch {
      return { ...DEFAULT_GDRIVE_VIEW_PREFS };
    }
  }
  if (!candidate || typeof candidate !== 'object') {
    return { ...DEFAULT_GDRIVE_VIEW_PREFS };
  }
  const obj = candidate as Record<string, unknown>;
  const mode: GdriveOrganizationMode =
    obj.mode === 'folder' || obj.mode === 'semua'
      ? obj.mode
      : DEFAULT_GDRIVE_VIEW_PREFS.mode;
  const layout: GdriveLayoutMode =
    obj.layout === 'list' || obj.layout === 'grid'
      ? obj.layout
      : DEFAULT_GDRIVE_VIEW_PREFS.layout;
  return { mode, layout };
}

export function readGdriveViewPrefs(): GdriveViewPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_GDRIVE_VIEW_PREFS };
  try {
    return parseGdriveViewPrefs(
      window.localStorage.getItem(GDRIVE_VIEW_PREFS_STORAGE_KEY),
    );
  } catch {
    return { ...DEFAULT_GDRIVE_VIEW_PREFS };
  }
}

export function saveGdriveViewPrefs(prefs: GdriveViewPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GDRIVE_VIEW_PREFS_STORAGE_KEY,
      JSON.stringify(parseGdriveViewPrefs(prefs)),
    );
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

export function splitFilenameExtension(name: string): {
  base: string;
  ext: string;
} {
  const clean = (name ?? '').trim();
  if (!clean) return { base: '', ext: '' };

  const lower = clean.toLowerCase();
  for (const compound of KNOWN_COMPOUND_EXTS) {
    if (lower.endsWith(compound) && clean.length > compound.length) {
      return {
        base: clean.slice(0, clean.length - compound.length),
        ext: clean.slice(clean.length - compound.length),
      };
    }
  }

  const lastDot = clean.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === clean.length - 1) {
    return { base: clean, ext: '' };
  }

  const candidateExt = clean.slice(lastDot);
  // Hindari menganggap angka desimal atau spasi di belakang titik sebagai ekstensi
  if (!/^\.[a-zA-Z0-9]{1,10}$/.test(candidateExt)) {
    return { base: clean, ext: '' };
  }

  return {
    base: clean.slice(0, lastDot),
    ext: candidateExt,
  };
}

export function formatFilenameKeepExtension(
  name: string,
  maxLength = 34,
): string {
  const clean = (name ?? '').trim();
  if (!clean) return '';
  const limit = Math.max(8, Math.round(maxLength));
  if (clean.length <= limit) return clean;

  const { base, ext } = splitFilenameExtension(clean);
  if (!ext) {
    return `${clean.slice(0, limit - 3).trimEnd()}...`;
  }

  const keepBaseLen = limit - ext.length - 3;
  if (keepBaseLen <= 1) {
    return `...${ext}`;
  }

  return `${base.slice(0, keepBaseLen).trimEnd()}...${ext}`;
}

export function getDocumentDisplayName(
  doc: Pick<DokumenFilingRecord, 'judul' | 'namaFile' | 'tipe'>,
): string {
  const tipe = doc.tipe ?? 'file';
  const judul = (doc.judul ?? '').trim();
  const namaFile = (doc.namaFile ?? '').trim();

  if (tipe === 'docs' || tipe === 'sheets') {
    return judul || namaFile || 'Dokumen Tanpa Judul';
  }

  if (judul) {
    const judulParts = splitFilenameExtension(judul);
    if (judulParts.ext) return judul;
    if (namaFile) {
      const fileParts = splitFilenameExtension(namaFile);
      if (fileParts.ext) {
        return `${judul}${fileParts.ext}`;
      }
    }
    return judul;
  }

  return namaFile || 'Berkas Tanpa Nama';
}

export function sanitizeGoogleThumbnailUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!SAFE_THUMBNAIL_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function resolveGdriveThumbnailUrl(
  doc: Pick<DokumenFilingRecord, 'googleFileId' | 'thumbnailUrl'>,
  size = 600,
): string | null {
  const fromField = sanitizeGoogleThumbnailUrl(doc.thumbnailUrl);
  if (fromField && size === 600) return fromField;
  if (doc.googleFileId) {
    const built = buildGoogleThumbnailUrl(doc.googleFileId, size);
    if (built) return built;
  }
  return fromField;
}

export function isImageDocument(
  doc: Pick<DokumenFilingRecord, 'mimeType' | 'namaFile' | 'judul' | 'tipe'>,
): boolean {
  if (doc.tipe === 'docs' || doc.tipe === 'sheets') return false;
  const mime = (doc.mimeType ?? '').trim().toLowerCase();
  if (mime.startsWith('image/')) return true;
  if (IMAGE_EXT_RE.test((doc.namaFile ?? '').trim())) return true;
  return IMAGE_EXT_RE.test((doc.judul ?? '').trim());
}

export function isPdfDocument(
  doc: Pick<DokumenFilingRecord, 'mimeType' | 'namaFile' | 'judul' | 'tipe'>,
): boolean {
  if (doc.tipe === 'docs' || doc.tipe === 'sheets') return false;
  const mime = (doc.mimeType ?? '').trim().toLowerCase();
  if (mime === 'application/pdf') return true;
  if (PDF_EXT_RE.test((doc.namaFile ?? '').trim())) return true;
  return PDF_EXT_RE.test((doc.judul ?? '').trim());
}

export interface GdriveFolderSummary {
  name: string;
  count: number;
  previewDocs: DokumenFilingRecord[];
}

export function groupDocsByFolder(
  docs: readonly DokumenFilingRecord[],
  knownFolderNames: readonly string[] = [],
): GdriveFolderSummary[] {
  const map = new Map<string, DokumenFilingRecord[]>();

  for (const rawName of knownFolderNames) {
    const clean = rawName.trim();
    if (!clean) continue;
    if (!map.has(clean)) map.set(clean, []);
  }

  for (const doc of docs) {
    const folder = (doc.kategoriRak ?? '').trim() || 'Umum';
    const existing = map.get(folder);
    if (existing) {
      existing.push(doc);
    } else {
      map.set(folder, [doc]);
    }
  }

  return Array.from(map.entries())
    .map(([name, list]) => ({
      name,
      count: list.length,
      previewDocs: list.slice(0, 4),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

export type DokumenPreviewMode =
  | 'image'
  | 'iframe'
  | 'workspace'
  | 'local_binary'
  | 'none';

export interface DokumenPreviewSpec {
  mode: DokumenPreviewMode;
  src: string | null;
  iframeFallbackSrc: string | null;
}

export function getSafePreviewSpec(doc: DokumenFilingRecord): DokumenPreviewSpec {
  const tipe = doc.tipe ?? 'file';

  if (tipe === 'docs' || tipe === 'sheets') {
    if (doc.googleFileId) {
      const embed = buildGoogleEmbedUrl(doc.googleFileId, tipe);
      if (embed) {
        return { mode: 'iframe', src: embed, iframeFallbackSrc: embed };
      }
    }
    const candidate = doc.googleEmbedUrl || doc.urlBerkas;
    if (candidate) {
      const checked = validateGoogleWorkspaceEmbedUrl(candidate, tipe);
      if (checked.ok) {
        return {
          mode: 'iframe',
          src: checked.embedUrl,
          iframeFallbackSrc: checked.embedUrl,
        };
      }
    }
    return { mode: 'workspace', src: null, iframeFallbackSrc: null };
  }

  if (doc.googleFileId) {
    const previewIframe = buildGoogleEmbedUrl(doc.googleFileId, 'file');
    if (isImageDocument(doc)) {
      const highResThumb = buildGoogleThumbnailUrl(doc.googleFileId, 1600);
      return {
        mode: 'image',
        src: highResThumb || previewIframe || null,
        iframeFallbackSrc: previewIframe || null,
      };
    }
    if (previewIframe) {
      return {
        mode: 'iframe',
        src: previewIframe,
        iframeFallbackSrc: previewIframe,
      };
    }
  }

  if (doc.mediaId) {
    return { mode: 'local_binary', src: null, iframeFallbackSrc: null };
  }

  if (doc.googleEmbedUrl) {
    try {
      const parsed = new URL(doc.googleEmbedUrl);
      if (
        parsed.protocol === 'https:' &&
        (parsed.hostname.toLowerCase() === 'drive.google.com' ||
          parsed.hostname.toLowerCase() === 'docs.google.com')
      ) {
        return {
          mode: 'iframe',
          src: parsed.toString(),
          iframeFallbackSrc: parsed.toString(),
        };
      }
    } catch {
      // Lanjut ke none
    }
  }

  return { mode: 'none', src: null, iframeFallbackSrc: null };
}
