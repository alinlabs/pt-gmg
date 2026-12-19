import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import {
  filterComboboxOptions,
  findComboboxOptionByValue,
  resolveComboboxHighlightIndex,
  type ComboboxOption,
} from '@/lib/utilitas/combobox';
import { cn } from '@/lib/utilitas/cn';

export type SelectOption = ComboboxOption;

export interface SelectChangeEvent {
  target: {
    value: string;
    name: string;
  };
  currentTarget: {
    value: string;
    name: string;
    form: HTMLFormElement | null;
  };
}

export interface SelectProps {
  label?: string;
  options: SelectOption[];
  placeholder?: string;
  hint?: string;
  error?: string;
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  required?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  emptyMessage?: string;
  allowCustomValue?: boolean;
  customOptionLabel?: (value: string) => string;
  normalizeCustomValue?: (raw: string) => string;
  'aria-label'?: string;
  className?: string;
  onChange?: (event: SelectChangeEvent) => void;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUpward: boolean;
}

export function Select({
  label,
  options,
  placeholder,
  hint,
  error,
  id,
  name,
  value,
  defaultValue,
  required,
  disabled = false,
  size = 'md',
  emptyMessage = 'Opsi tidak ditemukan',
  allowCustomValue = false,
  customOptionLabel,
  normalizeCustomValue,
  'aria-label': ariaLabel,
  className,
  onChange,
}: SelectProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listboxId = `${inputId}-listbox`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy =
    [errorId, hintId].filter(Boolean).join(' ') || undefined;

  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(
    defaultValue ?? (placeholder ? '' : (options[0]?.value ?? '')),
  );
  const currentValue = isControlled ? value : uncontrolledValue;

  const selectedOption = useMemo(
    () => findComboboxOptionByValue(options, currentValue),
    [options, currentValue],
  );

  const [open, setOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const [mounted, setMounted] = useState(false);

  const anchorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const normalizedCustomQuery = useMemo(() => {
    if (!allowCustomValue || !isFiltering) return '';
    return normalizeCustomValue
      ? normalizeCustomValue(searchQuery)
      : searchQuery.trim();
  }, [allowCustomValue, isFiltering, normalizeCustomValue, searchQuery]);

  const baseFilteredOptions = useMemo(
    () =>
      isFiltering
        ? filterComboboxOptions(options, searchQuery)
        : options,
    [isFiltering, options, searchQuery],
  );

  const canCreateCustom = useMemo(() => {
    if (!allowCustomValue || !isFiltering || !normalizedCustomQuery) {
      return false;
    }
    const key = normalizedCustomQuery.toLowerCase();
    return !options.some(
      (opt) =>
        opt.value.toLowerCase() === key || opt.label.toLowerCase() === key,
    );
  }, [allowCustomValue, isFiltering, normalizedCustomQuery, options]);

  const filteredOptions = useMemo(() => {
    if (!canCreateCustom) return baseFilteredOptions;
    const labelText = customOptionLabel
      ? customOptionLabel(normalizedCustomQuery)
      : `Gunakan "${normalizedCustomQuery}"`;
    return [
      ...baseFilteredOptions,
      { value: normalizedCustomQuery, label: labelText, __isCustom: true as const },
    ];
  }, [baseFilteredOptions, canCreateCustom, customOptionLabel, normalizedCustomQuery]);

  const updateMenuPosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow;
    const available = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(120, Math.min(260, available));
    const width = Math.max(rect.width, 160);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const left = Math.min(rect.left, maxLeft);

    setMenuPos({
      top: openUpward ? rect.top - 4 : rect.bottom + 4,
      left,
      width,
      maxHeight,
      openUpward,
    });
  }, []);

  const commitRawValue = useCallback(
    (rawValue: string) => {
      const cleaned = normalizeCustomValue
        ? normalizeCustomValue(rawValue)
        : rawValue.trim();
      if (!cleaned) return;
      const existing = options.find(
        (opt) =>
          opt.value.toLowerCase() === cleaned.toLowerCase() ||
          opt.label.toLowerCase() === cleaned.toLowerCase(),
      );
      const nextVal = existing ? existing.value : cleaned;
      if (!isControlled) {
        setUncontrolledValue(nextVal);
      }
      if (hiddenInputRef.current) {
        hiddenInputRef.current.value = nextVal;
      }
      setOpen(false);
      setIsFiltering(false);
      setSearchQuery('');
      setHighlightIndex(-1);
      onChange?.({
        target: {
          value: nextVal,
          name: name ?? '',
        },
        currentTarget: {
          value: nextVal,
          name: name ?? '',
          form: hiddenInputRef.current?.form ?? inputRef.current?.form ?? null,
        },
      });
    },
    [isControlled, name, normalizeCustomValue, onChange, options],
  );

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handleReposition = () => updateMenuPosition();
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        anchorRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      if (allowCustomValue && isFiltering && normalizedCustomQuery) {
        commitRawValue(normalizedCustomQuery);
        return;
      }
      setOpen(false);
      setIsFiltering(false);
      setSearchQuery('');
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [
    open,
    updateMenuPosition,
    allowCustomValue,
    isFiltering,
    normalizedCustomQuery,
    commitRawValue,
  ]);

  useEffect(() => {
    if (!open) return;
    if (highlightIndex < 0 || highlightIndex >= filteredOptions.length) {
      const selectedIdx = filteredOptions.findIndex(
        (opt) => opt.value === currentValue,
      );
      setHighlightIndex(selectedIdx >= 0 ? selectedIdx : filteredOptions.length > 0 ? 0 : -1);
    }
  }, [open, filteredOptions, currentValue, highlightIndex]);

  function openMenu(preserveFilter = false) {
    if (disabled) return;
    setOpen(true);
    if (!preserveFilter) {
      setIsFiltering(false);
      setSearchQuery('');
    }
    const idx = options.findIndex((o) => o.value === currentValue);
    setHighlightIndex(idx >= 0 ? idx : options.length > 0 ? 0 : -1);
  }

  function closeMenu() {
    setOpen(false);
    setIsFiltering(false);
    setSearchQuery('');
    setHighlightIndex(-1);
  }

  function commitOption(option: SelectOption) {
    if (!isControlled) {
      setUncontrolledValue(option.value);
    }
    if (hiddenInputRef.current) {
      hiddenInputRef.current.value = option.value;
    }
    closeMenu();
    onChange?.({
      target: {
        value: option.value,
        name: name ?? '',
      },
      currentTarget: {
        value: option.value,
        name: name ?? '',
        form: hiddenInputRef.current?.form ?? inputRef.current?.form ?? null,
      },
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        openMenu(isFiltering);
        return;
      }
      setHighlightIndex((prev) =>
        resolveComboboxHighlightIndex(prev, filteredOptions.length, 'next'),
      );
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openMenu(isFiltering);
        return;
      }
      setHighlightIndex((prev) =>
        resolveComboboxHighlightIndex(prev, filteredOptions.length, 'prev'),
      );
      return;
    }

    if (event.key === 'Enter' && open) {
      event.preventDefault();
      const targetOption =
        highlightIndex >= 0
          ? filteredOptions[highlightIndex]
          : filteredOptions.length === 1
            ? filteredOptions[0]
            : undefined;
      if (targetOption) {
        commitOption(targetOption);
      }
      return;
    }

    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopPropagation();
      closeMenu();
      return;
    }

    if (event.key === 'Tab' && open) {
      if (allowCustomValue && isFiltering && normalizedCustomQuery) {
        commitRawValue(normalizedCustomQuery);
      } else {
        closeMenu();
      }
    }
  }

  const displayValue = isFiltering
    ? searchQuery
    : (selectedOption?.label ?? (allowCustomValue ? currentValue : ''));

  const sizeClass =
    size === 'sm'
      ? 'min-h-9 pl-2.5 pr-8 py-1 text-[13px]'
      : 'min-h-11 pl-3.5 pr-9 py-2 text-sm';

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className={cn(
            'block font-normal text-[var(--warna-teks-muted)]',
            size === 'sm' ? 'text-[11px]' : 'text-xs',
          )}
        >
          {label}
          {required && (
            <span
              className="ml-1 text-[var(--warna-aksen-emas)]"
              aria-hidden="true"
            >
              *
            </span>
          )}
        </label>
      )}

      {name && (
        <input
          ref={hiddenInputRef}
          type="hidden"
          name={name}
          value={currentValue}
          disabled={disabled}
        />
      )}

      <div ref={anchorRef} className="relative">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            open && highlightIndex >= 0
              ? `${inputId}-opt-${highlightIndex}`
              : undefined
          }
          aria-label={!label ? ariaLabel : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          required={required}
          disabled={disabled}
          value={displayValue}
          placeholder={placeholder ?? selectedOption?.label ?? 'Ketik untuk mencari opsi...'}
          onFocus={() => {
            if (disabled) return;
            openMenu(false);
          }}
          onClick={() => {
            if (!open && !disabled) {
              openMenu(false);
            }
          }}
          onChange={(e) => {
            const nextQuery = e.target.value;
            setIsFiltering(true);
            setSearchQuery(nextQuery);
            setOpen(true);
            setHighlightIndex(0);
          }}
          onBlur={() => {
            if (allowCustomValue && isFiltering && normalizedCustomQuery) {
              commitRawValue(normalizedCustomQuery);
            }
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            'w-full rounded-md border bg-[var(--warna-permukaan)] text-[var(--warna-teks-utama)] transition-colors outline-none focus:outline-none focus-visible:outline-none',
            'placeholder:text-[var(--warna-teks-muted)]',
            'disabled:cursor-not-allowed disabled:opacity-50',
            sizeClass,
            error
              ? 'border-[var(--warna-error)] focus:border-[var(--warna-error)]'
              : open
                ? 'border-[var(--warna-aksen-emas)]'
                : 'border-[var(--warna-border)] hover:border-[var(--warna-border-kuat)] focus:border-[var(--warna-aksen-emas)]',
            className,
          )}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={open ? 'Tutup pilihan opsi' : 'Buka pilihan opsi'}
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={() => {
            if (disabled) return;
            if (open) {
              closeMenu();
            } else {
              inputRef.current?.focus();
              openMenu(false);
            }
          }}
          className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-[var(--warna-teks-muted)] hover:text-[var(--warna-aksen-emas)] disabled:pointer-events-none cursor-pointer"
        >
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 transition-transform duration-150',
              open && 'rotate-180 text-[var(--warna-aksen-emas)]',
            )}
            aria-hidden="true"
          />
        </button>
      </div>

      {mounted &&
        open &&
        menuPos &&
        createPortal(
          <ul
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={label ?? ariaLabel ?? 'Daftar opsi'}
            style={{
              position: 'fixed',
              top: menuPos.openUpward ? undefined : `${menuPos.top}px`,
              bottom: menuPos.openUpward
                ? `${window.innerHeight - menuPos.top}px`
                : undefined,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              maxHeight: `${menuPos.maxHeight}px`,
              zIndex: 80,
            }}
            className="gmg-layout-scroll overflow-y-auto rounded-md border border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan-elevated)] p-1 shadow-[var(--bayangan-elevated)]"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-2 text-xs text-[var(--warna-teks-muted)]">
                {emptyMessage}
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = idx === highlightIndex;
                const isCustomCreate = '__isCustom' in opt && Boolean(opt.__isCustom);
                return (
                  <li
                    key={`${opt.value}-${idx}`}
                    id={`${inputId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitOption(opt);
                    }}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-2 text-xs transition-colors',
                      isSelected
                        ? 'bg-[var(--warna-aksen-emas-halus)] font-semibold text-[var(--warna-aksen-emas)]'
                        : isCustomCreate
                          ? isHighlighted
                            ? 'bg-[var(--warna-aksen-emas-halus)] font-medium text-[var(--warna-aksen-emas)]'
                            : 'font-medium text-[var(--warna-aksen-emas)]/90'
                          : isHighlighted
                            ? 'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-teks-utama)]'
                            : 'text-[var(--warna-teks-sekunder)]',
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                  </li>
                );
              })
            )}
          </ul>,
          document.body,
        )}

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

export const Combobox = Select;
export type ComboboxProps = SelectProps;
