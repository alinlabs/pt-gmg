export interface PageMetaInput {
  title: string;
  description: string;
  canonicalUrl?: string;
  noindex?: boolean;
  ogType?: 'website' | 'article';
  ogImageUrl?: string | null;
  ogImageAlt?: string | null;
  siteName?: string;
}

export function buildPageMeta({
  title,
  description,
  canonicalUrl,
  noindex = false,
  ogType = 'website',
  ogImageUrl,
  ogImageAlt,
  siteName = 'PT Galaksi Mitra Gemilang (GMG)',
}: PageMetaInput) {
  const cleanImageUrl = ogImageUrl?.trim();
  const tags: Array<Record<string, string>> = [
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
    if (ogImageAlt?.trim()) {
      tags.push({ property: 'og:image:alt', content: ogImageAlt.trim() });
    }
  }

  if (canonicalUrl) {
    tags.push({ property: 'og:url', content: canonicalUrl });
    tags.push({ tagName: 'link', rel: 'canonical', href: canonicalUrl });
  }

  if (noindex) {
    tags.push({ name: 'robots', content: 'noindex, nofollow' });
  }

  return tags;
}
