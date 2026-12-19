import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { MoreVertical } from 'lucide-react';
import { cn } from '@/lib/utilitas/cn';

export interface ActionMenuItem {
  label: string;
  onClick?: () => void;
  href?: string;
  external?: boolean;
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  variant?: 'default' | 'danger';
  disabled?: boolean;
}

export interface ActionMenuProps {
  ariaLabel: string;
  items: ActionMenuItem[];
  className?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  placement: 'bottom' | 'top';
}

export function ActionMenu({ ariaLabel, items, className }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const visibleItems = items.filter(Boolean);

  function computePosition(): MenuPosition | null {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const estimatedWidth = 160;
    const estimatedHeight = visibleItems.length * 36 + 12;
    const margin = 8;

    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'bottom' | 'top' =
      spaceBelow < estimatedHeight + margin && rect.top > estimatedHeight + margin
        ? 'top'
        : 'bottom';

    const top =
      placement === 'bottom'
        ? rect.bottom + 4
        : Math.max(margin, rect.top - estimatedHeight - 4);

    let left = rect.right - estimatedWidth;
    if (left < margin) left = margin;
    if (left + estimatedWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - estimatedWidth - margin);
    }

    return { top, left, placement };
  }

  function handleToggle(event: ReactMouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    setPosition(computePosition());
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node | null;
      if (
        menuRef.current &&
        target &&
        !menuRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleScrollOrResize() {
      setOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  if (visibleItems.length === 0) return null;

  const menuPortal =
    open && position && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: `${position.top}px`,
              left: `${position.left}px`,
              minWidth: '160px',
              zIndex: 60,
            }}
            className={cn(
              'overflow-hidden rounded-lg border border-[var(--warna-border)] bg-[var(--warna-permukaan-elevated)] py-1 shadow-[var(--bayangan-elevated)]',
            )}
          >
            {visibleItems.map((item, idx) => {
              const Icon = item.icon;
              const isDanger = item.variant === 'danger';
              const prevIsDefault =
                idx > 0 && visibleItems[idx - 1]?.variant !== 'danger';

              const itemClass = cn(
                'flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
                isDanger
                  ? 'text-[var(--warna-error)] hover:bg-[var(--warna-error-bg)]'
                  : 'text-[var(--warna-teks-utama)] hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-aksen-emas)]',
              );

              const content = (
                <>
                  {Icon && (
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                  )}
                  <span className="truncate">{item.label}</span>
                </>
              );

              return (
                <div key={item.label}>
                  {isDanger && prevIsDefault && (
                    <div
                      role="separator"
                      className="my-1 border-t border-[var(--warna-border)]"
                    />
                  )}
                  {item.href ? (
                    item.external ? (
                      <a
                        role="menuitem"
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setOpen(false)}
                        className={itemClass}
                      >
                        {content}
                      </a>
                    ) : (
                      <Link
                        role="menuitem"
                        to={item.href}
                        onClick={() => setOpen(false)}
                        className={itemClass}
                      >
                        {content}
                      </Link>
                    )
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpen(false);
                        item.onClick?.();
                      }}
                      className={itemClass}
                    >
                      {content}
                    </button>
                  )}
                </div>
              );
            })}
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={handleToggle}
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--warna-teks-sekunder)] transition-colors hover:bg-[var(--warna-permukaan-sekunder)] hover:text-[var(--warna-teks-utama)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--warna-focus-ring)] cursor-pointer',
          open &&
            'bg-[var(--warna-permukaan-sekunder)] text-[var(--warna-aksen-emas)]',
          className,
        )}
      >
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      {menuPortal}
    </>
  );
}
