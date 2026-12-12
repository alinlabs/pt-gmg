import type { Route } from './+types/sitemap.route';
import { getPublicSiteUrl } from '@/config/env.server';
import { buildSitemapEntries, renderSitemapXml } from '@/lib/seo/sitemap';
import { getRepository } from '@/services/repository';

export async function loader({ request }: Route.LoaderArgs) {
  const repo = getRepository();
  const siteUrl = getPublicSiteUrl(request.url);

  const [layanan, portofolio, berita] = await Promise.all([
    repo.listLayananPublik(),
    repo.listPortofolioPublik(),
    repo.listBeritaPublik(),
  ]);

  const xml = renderSitemapXml(
    buildSitemapEntries({
      siteUrl,
      layanan,
      portofolio,
      berita,
    }),
  );

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
