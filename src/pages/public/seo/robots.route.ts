import type { Route } from './+types/robots.route';
import { getPublicSiteUrl } from '@/config/env.server';
import { buildRobotsTxt } from '@/lib/seo/sitemap';

export async function loader({ request }: Route.LoaderArgs) {
  const siteUrl = getPublicSiteUrl(request.url);
  const content = buildRobotsTxt(siteUrl);

  return new Response(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
