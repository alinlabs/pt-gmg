import type { Route } from './+types/route';
import { processKontakSubmission } from '@/services/kontak-handler';

function jsonResponse(
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string>,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      ...extraHeaders,
    },
  });
}

export async function loader() {
  return jsonResponse(
    405,
    {
      ok: false,
      code: 'METODE_TIDAK_DIIZINKAN',
      message: 'Akses GET tidak diizinkan pada endpoint ini.',
    },
    { Allow: 'POST' },
  );
}

export async function action({ request }: Route.ActionArgs) {
  const result = await processKontakSubmission(request);
  return jsonResponse(result.status, result.body, result.headers);
}
