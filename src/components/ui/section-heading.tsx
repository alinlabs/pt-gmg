import { cn } from '@/lib/utilitas/cn';

export interface SectionHeadingProps {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
}

export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  as: Heading = 'h2',
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn('max-w-2xl space-y-3', className)}>
      {eyebrow && (
        <p className="text-xs font-semibold tracking-wider text-[var(--warna-aksen-emas)]">
          {eyebrow}
        </p>
      )}
      <Heading
        id={id}
        className={cn(
          'font-semibold text-[var(--warna-teks-utama)]',
          Heading === 'h1'
            ? 'text-[clamp(2rem,4vw,3.125rem)] leading-[1.15]'
            : Heading === 'h2'
              ? 'text-[clamp(1.5rem,2.6vw,2.125rem)] leading-[1.24]'
              : 'text-xl leading-snug',
        )}
      >
        {title}
      </Heading>
      {description && (
        <p className="text-base leading-relaxed text-[var(--warna-teks-sekunder)]">
          {description}
        </p>
      )}
    </div>
  );
}
