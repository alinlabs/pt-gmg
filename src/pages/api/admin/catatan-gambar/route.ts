import type { Route } from './+types/route';
import {
  buildForwardedWorkerAuthHeaders,
  buildWorkerEndpointUrl,
  fetchWorkerHealthStatus,
  getCloudflareWorkerUrl,
} from '@/lib/cloudflare/worker-client';
import {
  CATATAN_IMAGE_MAX_BYTES,
  hasValidImageMagicBytes,
  validateNoteImageFileMeta,
} from '@/lib/utilitas/catatan-gambar';
import {
  assertAdminPermission,
  verifyAdminSessionFromRequest,
} from '@/services/admin-auth';
import { verifySameOriginRequest } from '@/services/kontak-handler';
import { sanitizeSafeImageUrl } from '@/services/local-portal-db';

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

const IMAGEKIT_FILE_ID_RE = /^[a-zA-Z0-9_-]{6,120}$/;

function getNotesImageKitConfig() {
  const privateKey = (process.env['IMAGEKIT-PRIVATE-KEY'] ?? '').trim();
  const rawBase = (process.env['IMAGEKIT-UPLOAD-FOLDER'] ?? '/gmg-portal')
    .trim()
    .replace(/\/+$/, '');
  const baseFolder = rawBase
    ? rawBase.startsWith('/')
      ? rawBase
      : `/${rawBase}`
    : '/gmg-portal';
  const folder = `${baseFolder}/catatan`;
  return {
    configured: Boolean(privateKey),
    privateKey,
    urlEndpoint: (process.env['IMAGEKIT-URL-ENDPOINT'] ?? '').trim() || null,
    folder,
  };
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = verifyAdminSessionFromRequest(request);
  const gate = assertAdminPermission(session, 'notes:read');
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

  const cfg = getNotesImageKitConfig();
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
  const gate = assertAdminPermission(session, 'notes:write');
  if (!gate.ok) {
    return jsonResponse(gate.status, {
      ok: false,
      message: gate.message,
    });
  }

  const cfg = getNotesImageKitConfig();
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
            message: 'Gagal terhubung ke Cloudflare Worker untuk menghapus gambar.',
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
          message: 'Gagal menghapus lampiran gambar dari ImageKit.io.',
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
        message: 'Tidak dapat terhubung ke layanan ImageKit.io saat menghapus gambar.',
      });
    }
  }

  if (workerBase) {
    const workerUploadUrl = buildWorkerEndpointUrl(
      '/api/media/imagekit/upload?ruang=catatan',
      workerBase,
    );
    if (workerUploadUrl) {
      try {
        const incomingForm = await request.formData();
        const fileField = incomingForm.get('file');
        if (!(fileField instanceof File)) {
          return jsonResponse(400, {
            ok: false,
            message: 'Pilih berkas gambar terlebih dahulu.',
          });
        }
        if (fileField.size <= 0 || fileField.size > CATATAN_IMAGE_MAX_BYTES) {
          return jsonResponse(400, {
            ok: false,
            message: 'Ukuran gambar catatan maksimal 5 MB.',
          });
        }
        const metaCheck = validateNoteImageFileMeta({
          name: fileField.name,
          type: fileField.type,
          size: fileField.size,
        });
        if (!metaCheck.ok) {
          return jsonResponse(400, {
            ok: false,
            message: metaCheck.message,
          });
        }
        const fileBytes = new Uint8Array(await fileField.arrayBuffer());
        if (!hasValidImageMagicBytes(fileBytes, metaCheck.mimeType)) {
          return jsonResponse(400, {
            ok: false,
            message: 'Isi berkas tidak cocok dengan format gambar yang dipilih.',
          });
        }
        const outgoingForm = new FormData();
        outgoingForm.append(
          'file',
          new Blob([fileBytes], { type: metaCheck.mimeType }),
          metaCheck.safeName,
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
              'Gagal mengunggah gambar catatan melalui Cloudflare Worker.',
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
          fileName: data.nama_berkas ?? metaCheck.safeName,
          mimeType: data.tipe_mime ?? metaCheck.mimeType,
          sizeBytes: data.ukuran_byte ?? fileField.size,
        });
      } catch {
        return jsonResponse(502, {
          ok: false,
          message: 'Gagal terhubung ke Cloudflare Worker untuk unggah gambar.',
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
        'ImageKit.io belum dikonfigurasi di server. Gambar catatan disimpan secara lokal di browser.',
    });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse(400, {
      ok: false,
      message: 'Format unggahan berkas tidak valid.',
    });
  }

  const fileField = formData.get('file');
  if (!(fileField instanceof File)) {
    return jsonResponse(400, {
      ok: false,
      message: 'Pilih berkas gambar terlebih dahulu.',
    });
  }

  if (fileField.size <= 0 || fileField.size > CATATAN_IMAGE_MAX_BYTES) {
    return jsonResponse(400, {
      ok: false,
      message: 'Ukuran gambar catatan maksimal 5 MB.',
    });
  }

  const metaCheck = validateNoteImageFileMeta({
    name: fileField.name,
    type: fileField.type,
    size: fileField.size,
  });
  if (!metaCheck.ok) {
    return jsonResponse(400, {
      ok: false,
      message: metaCheck.message,
    });
  }

  const buffer = await fileField.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!hasValidImageMagicBytes(bytes, metaCheck.mimeType)) {
    return jsonResponse(400, {
      ok: false,
      message: 'Isi berkas tidak cocok dengan format gambar yang dipilih.',
    });
  }

  const folder = cfg.folder;

  const uploadBody = new FormData();
  uploadBody.append(
    'file',
    new Blob([bytes], { type: metaCheck.mimeType }),
    metaCheck.safeName,
  );
  uploadBody.append('fileName', metaCheck.safeName);
  uploadBody.append('folder', folder);
  uploadBody.append('useUniqueFileName', 'true');

  const authHeader = `Basic ${Buffer.from(`${privateKey}:`).toString('base64')}`;

  try {
    const upstream = await fetch(
      'https://upload.imagekit.io/api/v1/files/upload',
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
        },
        body: uploadBody,
      },
    );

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
          data?.message || 'Gagal mengunggah gambar catatan ke ImageKit.io.',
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
      fileName: typeof data.name === 'string' ? data.name : metaCheck.safeName,
      mimeType: metaCheck.mimeType,
      sizeBytes: fileField.size,
    });
  } catch {
    return jsonResponse(502, {
      ok: false,
      message: 'Tidak dapat terhubung ke layanan ImageKit.io saat ini.',
    });
  }
}
