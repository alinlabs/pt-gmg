export function getPublicSiteUrl(requestUrl?: string): string {
  const configured =
    typeof process !== 'undefined'
      ? process.env?.SITE_URL?.trim() || process.env?.APP_URL?.trim()
      : undefined;

  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }

  if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      return parsed.origin;
    } catch {
      // Fallback aman
    }
  }

  return 'https://pt-gmg.com';
}
