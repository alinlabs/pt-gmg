import { useLoaderData } from 'react-router';
import type { Route } from './+types/route';
import { PublicLayout } from '@/components/layout/public-layout';
import { getPublicSiteUrl } from '@/config/env.server';
import { buildPageMeta } from '@/lib/seo/metadata';
import {
  buildOrganizationSchema,
  buildWebSiteSchema,
} from '@/lib/seo/schema';
import { getRepository } from '@/services/repository';
import { SectionBerita } from './sections/section-berita';
import { SectionCta } from './sections/section-cta';
import { SectionHero } from './sections/section-hero';
import { SectionKepercayaan } from './sections/section-kepercayaan';
import { SectionLayanan } from './sections/section-layanan';
import { SectionPendekatan } from './sections/section-pendekatan';
import { SectionPortofolio } from './sections/section-portofolio';

export function meta({ loaderData }: Route.MetaArgs) {
  const canonicalUrl = loaderData?.siteUrl
    ? `${loaderData.siteUrl}/`
    : undefined;
  return buildPageMeta({
    title: 'PT Galaksi Mitra Gemilang (GMG) — Solusi Pengadaan, Digital, & OEM/TKDN',
    description:
      'PT Galaksi Mitra Gemilang (GMG) berdiri sejak 2021 di Jakarta. Menyediakan solusi Sales & Marketing, Software & AI Automation, serta fasilitasi OEM, White Label & TKDN.',
    canonicalUrl,
  });
}

export async function loader({ request }: Route.LoaderArgs) {
  const repo = getRepository();
  const siteUrl = getPublicSiteUrl(request.url);
  const [situs, layanan, portofolio, berita] = await Promise.all([
    repo.getPengaturanSitus(),
    repo.listLayananPublik(),
    repo.listPortofolioPublik(),
    repo.listBeritaPublik(),
  ]);

  return {
    siteUrl,
    situs,
    layanan,
    portofolio,
    berita,
    organizationSchema: buildOrganizationSchema(situs, siteUrl),
    webSiteSchema: buildWebSiteSchema(situs, siteUrl),
  };
}

export default function BerandaRoute() {
  const {
    situs,
    layanan,
    portofolio,
    berita,
    organizationSchema,
    webSiteSchema,
  } = useLoaderData<typeof loader>();

  return (
    <PublicLayout situs={situs}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteSchema) }}
      />
      <SectionHero situs={situs} />
      <SectionKepercayaan situs={situs} />
      <SectionLayanan layanan={layanan} />
      <SectionPendekatan />
      <SectionPortofolio items={portofolio} />
      <SectionBerita items={berita} />
      <SectionCta />
    </PublicLayout>
  );
}
