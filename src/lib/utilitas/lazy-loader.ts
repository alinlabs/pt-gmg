export type BrandLazyLoaderMode =
  | 'inline'
  | 'block'
  | 'overlay'
  | 'panel'
  | 'fullscreen';

export type BrandLazyLoaderSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export type RouteTransitionScope = 'fullscreen' | 'panel';

export interface BrandLazySizeSpec {
  ringPx: number;
  logoPx: number;
  strokeWidth: number;
  radius: number;
  circumference: number;
}

const RAW_SIZES: Record<
  BrandLazyLoaderSize,
  { ringPx: number; logoPx: number; strokeWidth: number }
> = {
  xs: { ringPx: 28, logoPx: 15, strokeWidth: 2.25 },
  sm: { ringPx: 40, logoPx: 22, strokeWidth: 2.5 },
  md: { ringPx: 56, logoPx: 30, strokeWidth: 3 },
  lg: { ringPx: 76, logoPx: 40, strokeWidth: 3.25 },
  xl: { ringPx: 96, logoPx: 52, strokeWidth: 3.5 },
};

function computeSpec(spec: {
  ringPx: number;
  logoPx: number;
  strokeWidth: number;
}): BrandLazySizeSpec {
  const radius = (spec.ringPx - spec.strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  return { ...spec, radius, circumference };
}

export const BRAND_LAZY_SIZES: Record<BrandLazyLoaderSize, BrandLazySizeSpec> = {
  xs: computeSpec(RAW_SIZES.xs),
  sm: computeSpec(RAW_SIZES.sm),
  md: computeSpec(RAW_SIZES.md),
  lg: computeSpec(RAW_SIZES.lg),
  xl: computeSpec(RAW_SIZES.xl),
};

export function isAdminRoutePath(pathname: string): boolean {
  const clean = (pathname || '').trim();
  return clean === '/admin' || clean.startsWith('/admin/');
}

export function isAdminLoginUrl(pathname: string, search = ''): boolean {
  if ((pathname || '').trim() !== '/admin') return false;
  if (!search) return false;
  const raw = search.startsWith('?') ? search.slice(1) : search;
  return new URLSearchParams(raw).get('auth') === 'login';
}

export function resolveRouteTransitionScope(
  currentPathname: string,
  targetPathname?: string | null,
  currentSearch = '',
  targetSearch = '',
): RouteTransitionScope {
  if (
    isAdminLoginUrl(currentPathname, currentSearch) ||
    (targetPathname && isAdminLoginUrl(targetPathname, targetSearch))
  ) {
    return 'fullscreen';
  }
  if (
    isAdminRoutePath(currentPathname) &&
    targetPathname &&
    isAdminRoutePath(targetPathname)
  ) {
    return 'panel';
  }
  return 'fullscreen';
}

export function resolveLazyLoaderModeClass(
  mode: BrandLazyLoaderMode,
  transparent = false,
): string {
  switch (mode) {
    case 'inline':
      return 'inline-flex flex-row items-center justify-center gap-2';
    case 'overlay':
      return transparent
        ? 'absolute inset-0 z-30 flex flex-col items-center justify-center gap-2.5'
        : 'absolute inset-0 z-30 flex flex-col items-center justify-center gap-2.5 rounded-[inherit] bg-[var(--warna-latar)]/48 backdrop-blur-sm';
    case 'panel':
      return transparent
        ? 'absolute inset-0 z-40 flex flex-col items-center justify-center gap-3'
        : 'absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-[var(--warna-latar)]/48 backdrop-blur-md';
    case 'fullscreen':
      return transparent
        ? 'fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3'
        : 'fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3 bg-[var(--warna-latar)]/48 backdrop-blur-md';
    case 'block':
    default:
      return 'flex w-full flex-col items-center justify-center gap-2.5 py-8';
  }
}

export function shouldShowTransitionLoader(
  navigationState: string,
  elapsedMs: number,
  delayMs = 150,
): boolean {
  if (navigationState !== 'loading') return false;
  return elapsedMs >= Math.max(0, delayMs);
}
