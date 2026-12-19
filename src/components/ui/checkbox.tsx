import { useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utilitas/cn';

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  hint?: string;
  error?: string;
}

export function Checkbox({
  label,
  hint,
  error,
  id,
  required,
  className,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  const hintId = hint ? `${checkboxId}-hint` : undefined;
  const errorId = error ? `${checkboxId}-error` : undefined;
  const describedBy =
    [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1">
      <div className="flex items-start gap-3">
        <input
          id={checkboxId}
          type="checkbox"
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'mt-1 h-4 w-4 shrink-0 rounded border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] accent-[var(--warna-aksen-emas-bg)] cursor-pointer',
            className,
          )}
          {...props}
        />
        <label
          htmlFor={checkboxId}
          className="text-sm leading-relaxed text-[var(--warna-teks-sekunder)] cursor-pointer select-none"
        >
          {label}
          {required && (
            <span className="ml-1 text-[var(--warna-aksen-emas)]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      </div>
      {hint && !error && (
        <p id={hintId} className="pl-7 text-xs text-[var(--warna-teks-muted)]">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="pl-7 text-xs font-medium text-[var(--warna-error)]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
