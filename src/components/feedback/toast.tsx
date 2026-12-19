import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utilitas/cn';

export type ToastStatus = 'info' | 'sukses' | 'peringatan' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  status: ToastStatus;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const statusStyle: Record<ToastStatus, string> = {
  info: 'border-[var(--warna-border-kuat)] bg-[var(--warna-permukaan)] text-[var(--warna-teks-utama)]',
  sukses:
    'border-[var(--warna-sukses-border)] bg-[var(--warna-sukses-bg)] text-[var(--warna-sukses)]',
  peringatan:
    'border-[var(--warna-peringatan-border)] bg-[var(--warna-peringatan-bg)] text-[var(--warna-peringatan)]',
  error:
    'border-[var(--warna-error-border)] bg-[var(--warna-error-bg)] text-[var(--warna-error)]',
};

function ToastIcon({ status }: { status: ToastStatus }) {
  if (status === 'sukses') {
    return <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  if (status === 'error' || status === 'peringatan') {
    return <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  return <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    [],
  );

  const value = useMemo(
    () => ({ pushToast, dismissToast }),
    [pushToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start justify-between gap-3 rounded-lg border p-4 shadow-[var(--bayangan-elevated)]',
              statusStyle[item.status],
            )}
          >
            <div className="flex items-start gap-2.5">
              <ToastIcon status={item.status} />
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">{item.title}</p>
                {item.description && (
                  <p className="text-xs opacity-90">{item.description}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label={`Tutup notifikasi ${item.title}`}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded opacity-80 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast harus digunakan di dalam ToastProvider');
  }
  return ctx;
}
