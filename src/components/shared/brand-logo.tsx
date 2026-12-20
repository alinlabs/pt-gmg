import { cn } from '@/lib/utilitas/cn';

export const BRAND_LOGO_ASSETS = {
  light: '/gambar/logo-gold.webp',
  dark: '/gambar/logo-gold.webp',
  favicon: '/gambar/logo.ico',
} as const;

export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'h-6 w-6',
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
  xl: 'h-14 w-14',
};

export interface BrandLogoProps {
  size?: BrandLogoSize;
  alt?: string;
  decorative?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 'md',
  alt = 'Logo PT Galaksi Mitra Gemilang (GMG)',
  decorative = true,
  className,
}: BrandLogoProps) {
  const sizeClass = SIZE_CLASSES[size];
  const resolvedAlt = decorative ? '' : alt;

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center select-none',
        sizeClass,
        className,
      )}
      aria-hidden={decorative ? 'true' : undefined}
      data-testid="gmg-brand-logo"
    >
      <img
        src={BRAND_LOGO_ASSETS.dark}
        alt={resolvedAlt}
        width={40}
        height={40}
        decoding="async"
        className="block h-full w-full object-contain"
        data-theme-variant="dark"
      />
    </span>
  );
}
