import { useId, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utilitas/cn';

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Textarea({
  label,
  hint,
  error,
  id,
  required,
  rows = 4,
  className,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const hintId = hint ? `${textareaId}-hint` : undefined;
  const errorId = error ? `${textareaId}-error` : undefined;
  const describedBy =
    [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={textareaId}
        className="block text-sm font-medium text-[var(--warna-teks-utama)]"
      >
        {label}
        {required && (
          <span className="ml-1 text-[var(--warna-aksen-emas)]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <textarea
        id={textareaId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'w-full rounded-md border bg-[var(--warna-permukaan)] px-3.5 py-2.5 text-sm text-[var(--warna-teks-utama)] transition-colors outline-none focus:outline-none focus-visible:outline-none',
          'placeholder:text-[var(--warna-teks-muted)]',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error
            ? 'border-[var(--warna-error)] focus:border-[var(--warna-error)]'
            : 'border-[var(--warna-border)] hover:border-[var(--warna-border-kuat)] focus:border-[var(--warna-aksen-emas)] focus:bg-[var(--warna-permukaan)]',
          className,
        )}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="text-xs text-[var(--warna-teks-muted)]">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-[var(--warna-error)]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
