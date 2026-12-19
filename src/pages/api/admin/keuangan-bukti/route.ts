import type { Route } from './+types/route';
import {
  buildForwardedWorkerAuthHeaders,
  buildWorkerEndpointUrl,
  fetchWorkerHealthStatus,
  getCloudflareWorkerUrl,
} from '@/lib/cloudflare/worker-client';
import {
  assertAdminPermission,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';
import { verifySameOriginRequest } from '@/services/kontak-handler';
import { sanitizeSafeImageUrl } from '@/services/local-portal-db';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function hasValidImageMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === 'image/gif') {
    return (
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38
    );
  }
  if (mimeType === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

function sanitizeFileName(rawName: string, mimeType: string): string {
  const base = rawName
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
  if (base && base.length >= 3) return base;
  const ext =
    mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/webp'
        ? 'webp'
        : mimeType === 'image/gif'
          ? 'gif'
          : 'jpg';
  return `bukti_${Date.now()}.${ext}`;
}

const IMAGEKIT_FILE_ID_RE = /^[a-zA-Z0-9_-]{6,120}$/;

function getKeuanganImageKitConfig() {
  const privateKey = (process.env['IMAGEKIT-PRIVATE-KEY'] ?? '').trim();
  const rawBase = (process.env['IMAGEKIT-UPLOAD-FOLDER'] ?? '/gmg-portal')
    .trim()
    .replace(/\/+$/, '');
  const baseFolder = rawBase
    ? rawBase.startsWith('/')
      ? rawBase
      : `/${rawBase}`
    : '/gmg-portal';
  const folder = `${baseFolder}/keuangan`;
  return {
    configured: Boolean(privateKey),
    privateKey,
    urlEndpoint: (process.env['IMAGEKIT-URL-ENDPOINT'] ?? '').trim() || null,
    folder,
  };
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = verifyAdminSessionFromRequest(request);
  const gate = assertAdminPermission(session, 'finance:read');
  if (!gate.ok) {
    return jsonResponse(gate.status, {
      ok: false,
      message: gate.message,
    });
  }

  if (getCloudflareWorkerUrl()) {
    const health = await fetchWorkerHealthStatus();
    return jsonResponse(200, {
      ok: true,
      mode: 'cloudflare_worker',
      provider: 'imagekit',
      configured: Boolean(health?.imagekitSiap),
    });
  }

  const cfg = getKeuanganImageKitConfig();
  return jsonResponse(200, {
    ok: true,
    mode: 'direct',
    provider: 'imagekit',
    configured: cfg.configured,
    urlEndpoint: cfg.urlEndpoint,
    folder: cfg.folder,
  });
}

export async function action({ request }: Route.ActionArgs) {
  if (!verifySameOriginRequest(request)) {
    return jsonResponse(403, {
      ok: false,
      message: 'Permintaan ditolak karena asal permintaan tidak sah.',
    });
  }

  const session = verifyAdminSessionFromRequest(request);
  const gate = assertAdminPermission(session, 'finance:write');
  if (!gate.ok) {
    return jsonResponse(gate.status, {
      ok: false,
      message: gate.message,
    });
  }

  const cfg = getKeuanganImageKitConfig();
  const workerBase = getCloudflareWorkerUrl();

  if (request.method.toUpperCase() === 'DELETE') {
    const body = (await request.json().catch(() => null)) as {
      fileId?: unknown;
    } | null;
    const fileId =
      typeof body?.fileId === 'string' ? body.fileId.trim() : '';
    if (!IMAGEKIT_FILE_ID_RE.test(fileId)) {
      return jsonResponse(400, {
        ok: false,
        message: 'ID berkas ImageKit.io tidak valid.',
      });
    }

    if (workerBase) {
      const workerDeleteUrl = buildWorkerEndpointUrl(
        '/api/media/imagekit/hapus',
        workerBase,
      );
      if (workerDeleteUrl) {
        try {
          const resp = await fetch(workerDeleteUrl, {
            method: 'DELETE',
            headers: buildForwardedWorkerAuthHeaders(request, {
              'Content-Type': 'application/json; charset=utf-8',
            }),
            body: JSON.stringify({ id_berkas_imagekit: fileId }),
          });
          const data = await resp.json().catch(() => null);
          return jsonResponse(resp.status, data ?? { ok: resp.ok, fileId });
        } catch {
          return jsonResponse(502, {
            ok: false,
            message: 'Gagal terhubung ke Cloudflare Worker untuk menghapus bukti.',
          });
        }
      }
    }

    if (!cfg.configured) {
      return jsonResponse(200, {
        ok: true,
        skipped: true,
        message: 'ImageKit.io belum dikonfigurasi; tidak ada berkas jarak jauh yang dihapus.',
      });
    }
    const authHeader = `Basic ${Buffer.from(`${cfg.privateKey}:`).toString('base64')}`;
    try {
      const upstream = await fetch(
        `https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: authHeader },
        },
      );
      if (!upstream.ok && upstream.status !== 404) {
        return jsonResponse(502, {
          ok: false,
          message: 'Gagal menghapus bukti transaksi dari ImageKit.io.',
        });
      }
      return jsonResponse(200, {
        ok: true,
        provider: 'imagekit',
        fileId,
      });
    } catch {
      return jsonResponse(502, {
        ok: false,
        message: 'Tidak dapat terhubung ke layanan ImageKit.io saat menghapus bukti.',
      });
    }
  }

  if (workerBase) {
    const workerUploadUrl = buildWorkerEndpointUrl(
      '/api/media/imagekit/upload?ruang=keuangan',
      workerBase,
    );
    if (workerUploadUrl) {
      try {
        const incomingForm = await request.formData();
        const fileField = incomingForm.get('file');
        if (!(fileField instanceof File)) {
          return jsonResponse(400, {
            ok: false,
            message: 'Pilih berkas gambar bukti transaksi terlebih dahulu.',
          });
        }
        if (fileField.size <= 0 || fileField.size > MAX_UPLOAD_BYTES) {
          return jsonResponse(400, {
            ok: false,
            message: 'Ukuran gambar bukti transaksi maksimal 5 MB.',
          });
        }
        const mimeType = fileField.type.toLowerCase();
        if (!ALLOWED_MIME_TYPES.has(mimeType)) {
          return jsonResponse(400, {
            ok: false,
            message: 'Format gambar harus JPG, PNG, WebP, atau GIF.',
          });
        }
        const fileBytes = new Uint8Array(await fileField.arrayBuffer());
        if (!hasValidImageMagicBytes(fileBytes, mimeType)) {
          return jsonResponse(400, {
            ok: false,
            message: 'Isi berkas tidak cocok dengan format gambar yang dipilih.',
          });
        }
        const safeName = sanitizeFileName(fileField.name, mimeType);
        const outgoingForm = new FormData();
        outgoingForm.append(
          'file',
          new Blob([fileBytes], { type: mimeType }),
          safeName,
        );
        const resp = await fetch(workerUploadUrl, {
          method: 'POST',
          headers: buildForwardedWorkerAuthHeaders(request),
          body: outgoingForm,
        });
        const data = (await resp.json().catch(() => null)) as {
          ok?: boolean;
          url_imagekit?: string;
          id_berkas_imagekit?: string;
          nama_berkas?: string;
          tipe_mime?: string;
          ukuran_byte?: number;
          pesan?: string;
        } | null;
        if (!resp.ok || !data?.ok || !data.url_imagekit) {
          return jsonResponse(resp.status || 502, {
            ok: false,
            message:
              data?.pesan ||
              'Gagal mengunggah bukti transaksi melalui Cloudflare Worker.',
          });
        }
        const safeWorkerUrl = sanitizeSafeImageUrl(data.url_imagekit);
        if (!safeWorkerUrl) {
          return jsonResponse(502, {
            ok: false,
            message: 'Respons URL gambar dari Cloudflare Worker tidak valid.',
          });
        }
        return jsonResponse(200, {
          ok: true,
          provider: 'imagekit',
          url: safeWorkerUrl,
          fileId: data.id_berkas_imagekit ?? '',
          fileName: data.nama_berkas ?? safeName,
          mimeType: data.tipe_mime ?? mimeType,
          sizeBytes: data.ukuran_byte ?? fileField.size,
        });
      } catch {
        return jsonResponse(502, {
          ok: false,
          message: 'Gagal terhubung ke Cloudflare Worker untuk unggah bukti.',
        });
      }
    }
  }

  const privateKey = (process.env['IMAGEKIT-PRIVATE-KEY'] ?? '').trim();
  if (!privateKey) {
    return jsonResponse(503, {
      ok: false,
      code: 'IMAGEKIT_NOT_CONFIGURED',
      message:
        'ImageKit.io belum dikonfigurasi di server. Tambahkan IMAGEKIT-PRIVATE-KEY pada environment/secrets server, atau tempelkan URL gambar https:// langsung di kolom URL Bukti Transaksi.',
    });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse(400, {
      ok: false,
      message: 'Format unggahan file tidak valid.',
    });
  }

  const fileField = formData.get('file');
  if (!(fileField instanceof File)) {
    return jsonResponse(400, {
      ok: false,
      message: 'Pilih berkas gambar bukti transaksi terlebih dahulu.',
    });
  }

  if (fileField.size <= 0 || fileField.size > MAX_UPLOAD_BYTES) {
    return jsonResponse(400, {
      ok: false,
      message: 'Ukuran gambar bukti transaksi maksimal 5 MB.',
    });
  }

  const mimeType = fileField.type.toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return jsonResponse(400, {
      ok: false,
      message: 'Format gambar harus JPG, PNG, WebP, atau GIF.',
    });
  }

  const buffer = await fileField.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!hasValidImageMagicBytes(bytes, mimeType)) {
    return jsonResponse(400, {
      ok: false,
      message: 'Isi berkas tidak cocok dengan format gambar yang dipilih.',
    });
  }

  const safeName = sanitizeFileName(fileField.name, mimeType);
  const folder = cfg.folder;

  const uploadBody = new FormData();
  uploadBody.append('file', new Blob([bytes], { type: mimeType }), safeName);
  uploadBody.append('fileName', safeName);
  uploadBody.append('folder', folder);
  uploadBody.append('useUniqueFileName', 'true');

  const authHeader = `Basic ${Buffer.from(`${privateKey}:`).toString('base64')}`;

  try {
    const upstream = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
      },
      body: uploadBody,
    });

    const data = (await upstream.json().catch(() => null)) as {
      url?: string;
      fileId?: string;
      name?: string;
      message?: string;
    } | null;

    if (!upstream.ok || !data?.url) {
      return jsonResponse(502, {
        ok: false,
        message:
          data?.message ||
          'Gagal mengunggah gambar bukti transaksi ke ImageKit.io.',
      });
    }

    const safeUrl = sanitizeSafeImageUrl(data.url);
    if (!safeUrl) {
      return jsonResponse(502, {
        ok: false,
        message: 'Respons URL gambar dari ImageKit.io tidak valid.',
      });
    }

    return jsonResponse(200, {
      ok: true,
      provider: 'imagekit',
      url: safeUrl,
      fileId: typeof data.fileId === 'string' ? data.fileId : '',
      fileName: typeof data.name === 'string' ? data.name : safeName,
      mimeType,
      sizeBytes: fileField.size,
    });
  } catch {
    return jsonResponse(502, {
      ok: false,
      message: 'Tidak dapat terhubung ke layanan ImageKit.io saat ini.',
    });
  }
}
