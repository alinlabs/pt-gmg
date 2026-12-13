export const DEFAULT_SITE_NAME = 'PT Galaksi Mitra Gemilang (GMG)';
export const DEFAULT_OG_IMAGE_PATH = '/gambar/logo-gold.webp';
export const DEFAULT_OG_IMAGE_ALT = 'Logo resmi PT Galaksi Mitra Gemilang (GMG)';

export function buildDefaultOgImageUrl(siteUrl?: string | null): string | undefined {
  const cleanSiteUrl = siteUrl?.trim().replace(/\/+$/, '');
  if (!cleanSiteUrl) {
    return undefined;
  }
  return `${cleanSiteUrl}${DEFAULT_OG_IMAGE_PATH}`;
}

export interface PageMetaInput {
  title: string;
  description: string;
  canonicalUrl?: string;
  ogUrl?: string;
  siteUrl?: string;
  noindex?: boolean;
  ogType?: 'website' | 'article';
  ogImageUrl?: string | null;
  ogImageAlt?: string | null;
  siteName?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown> | null | undefined>;
}

export function buildPageMeta({
  title,
  description,
  canonicalUrl,
  ogUrl,
  siteUrl,
  noindex = false,
  ogType = 'website',
  ogImageUrl,
  ogImageAlt,
  siteName = DEFAULT_SITE_NAME,
  jsonLd,
}: PageMetaInput) {
  const fallbackImage = ogImageUrl === undefined ? buildDefaultOgImageUrl(siteUrl) : undefined;
  const cleanImageUrl = (ogImageUrl?.trim() || fallbackImage)?.trim();
  const cleanImageAlt = (ogImageAlt?.trim() || (cleanImageUrl ? DEFAULT_OG_IMAGE_ALT : '')) || undefined;
  const resolvedOgUrl = ogUrl?.trim() || canonicalUrl?.trim();

  const tags: Array<Record<string, unknown>> = [
    { title },
    { name: 'description', content: description },
    { property: 'og:type', content: ogType },
    { property: 'og:locale', content: 'id_ID' },
    { property: 'og:site_name', content: siteName },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    {
      name: 'twitter:card',
      content: cleanImageUrl ? 'summary_large_image' : 'summary',
    },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
  ];

  if (cleanImageUrl) {
    tags.push({ property: 'og:image', content: cleanImageUrl });
    tags.push({ name: 'twitter:image', content: cleanImageUrl });
    if (cleanImageAlt) {
      tags.push({ property: 'og:image:alt', content: cleanImageAlt });
    }
  }

  if (resolvedOgUrl) {
    tags.push({ property: 'og:url', content: resolvedOgUrl });
  }

  if (canonicalUrl) {
    tags.push({ tagName: 'link', rel: 'canonical', href: canonicalUrl });
  }

  if (noindex) {
    tags.push({ name: 'robots', content: 'noindex, nofollow' });
  }

  if (jsonLd) {
    const schemas = (Array.isArray(jsonLd) ? jsonLd : [jsonLd]).filter(
      (item): item is Record<string, unknown> => Boolean(item),
    );
    for (const schema of schemas) {
      tags.push({ 'script:ld+json': schema });
    }
  }

  return tags;
}

const BYPASS_ROUTE_COPY: Record<string, { title: string; description: string }> = {
  '/admin': {
    title: 'Akses Cepat Portal Admin GMG — Mode Bypass',
    description:
      'Masuk instan ke dashboard manajemen internal PT Galaksi Mitra Gemilang (GMG) untuk tinjauan langsung tanpa login manual.',
  },
  '/admin/pelanggan': {
    title: 'Akses Cepat Database Pelanggan — Portal GMG',
    description:
      'Tautan bypass langsung menuju daftar pelanggan, histori 6 layanan, dan progres penawaran proyek PT Galaksi Mitra Gemilang.',
  },
  '/admin/principal': {
    title: 'Akses Cepat Principal & Produk — Portal GMG',
    description:
      'Tautan bypass langsung menuju katalog prinsipal, daftar produk pengadaan, dan histori kerja sama internal GMG.',
  },
  '/admin/crm': {
    title: 'Akses Cepat CRM & Geomarketing — Portal GMG',
    description:
      'Tautan bypass langsung menuju pipeline prospek B2B, tindak lanjut klien, dan peta sebaran wilayah operasional GMG.',
  },
  '/admin/keuangan': {
    title: 'Akses Cepat Keuangan & Arus Kas — Portal GMG',
    description:
      'Tautan bypass langsung menuju pencatatan transaksi, arus kas, dan ringkasan keuangan internal PT Galaksi Mitra Gemilang.',
  },
  '/admin/penawaran': {
    title: 'Akses Cepat Penawaran & Invoice — Portal GMG',
    description:
      'Tautan bypass langsung menuju pengelolaan penawaran harga, faktur bisnis, dan dokumen komersial resmi GMG.',
  },
  '/admin/berita': {
    title: 'Akses Cepat Redaksi Berita — Portal GMG',
    description:
      'Tautan bypass langsung menuju panel penyuntingan artikel berita, taksonomi SEO, dan publikasi konten resmi GMG.',
  },
  '/admin/operasional': {
    title: 'Akses Cepat Operasional & SOP — Portal GMG',
    description:
      'Tautan bypass langsung menuju rencana operasional 90 hari, SOP divisi, dan pelacakan KPI internal PT Galaksi Mitra Gemilang.',
  },
  '/admin/pengaturan': {
    title: 'Akses Cepat Pengaturan Portal & Tema — GMG',
    description:
      'Tautan bypass langsung menuju pengaturan tema tampilan, akun aktif, dan konfigurasi portal internal PT Galaksi Mitra Gemilang.',
  },
};

export function buildBypassMeta(options?: {
  siteUrl?: string | null;
  targetPath?: string | null;
}) {
  const normalizedTarget = options?.targetPath?.trim() || '/admin/login';
  const copy = BYPASS_ROUTE_COPY[normalizedTarget] ?? {
    title: 'Akses Cepat Portal Internal GMG — Mode Bypass',
    description:
      'Tautan khusus akses instan tanpa login manual ke ruang kerja internal tim & manajemen PT Galaksi Mitra Gemilang (GMG).',
  };

  const cleanSiteUrl = options?.siteUrl?.trim().replace(/\/+$/, '');
  const bypassOgUrl = cleanSiteUrl
    ? `${cleanSiteUrl}${normalizedTarget === '/admin/login' ? '/admin/login' : normalizedTarget}?bypass=true`
    : undefined;
  const ogImageUrl = buildDefaultOgImageUrl(cleanSiteUrl) ?? DEFAULT_OG_IMAGE_PATH;

  return buildPageMeta({
    title: copy.title,
    description: copy.description,
    ogUrl: bypassOgUrl,
    ogImageUrl,
    ogImageAlt: 'Logo Portal Internal PT Galaksi Mitra Gemilang (GMG) — Mode Bypass',
    siteName: 'Portal Internal GMG — Mode Bypass',
    noindex: true,
  });
}
