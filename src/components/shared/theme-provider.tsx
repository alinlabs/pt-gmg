import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utilitas/cn';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'gmg-theme';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolved);
  root.style.colorScheme = resolved;
}

export function ThemeInitScript() {
  const scriptContent = `
    (function() {
      try {
        var stored = window.localStorage.getItem('${STORAGE_KEY}');
        var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        var resolved = (stored === 'light' || stored === 'dark')
          ? stored
          : (prefersDark ? 'dark' : 'light');
        var root = document.documentElement;
        root.classList.remove('light', 'dark');
        root.classList.add(resolved);
        root.style.colorScheme = resolved;
      } catch (e) {}
    })();
  `;

  return (
    <script
      dangerouslySetInnerHTML={{ __html: scriptContent }}
      suppressHydrationWarning
    />
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('dark');

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initialPref: ThemePreference =
      stored === 'light' || stored === 'dark' || stored === 'system'
        ? stored
        : 'system';
    const nextResolved =
      initialPref === 'system' ? getSystemTheme() : initialPref;

    setPreferenceState(initialPref);
    setResolvedTheme(nextResolved);
    applyThemeToDocument(nextResolved);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      const currentStored = window.localStorage.getItem(STORAGE_KEY);
      if (!currentStored || currentStored === 'system') {
        const sys = getSystemTheme();
        setResolvedTheme(sys);
        applyThemeToDocument(sys);
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    const resolved = next === 'system' ? getSystemTheme() : next;
    setResolvedTheme(resolved);
    applyThemeToDocument(resolved);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ResolvedTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    setPreference(next);
  }, [resolvedTheme, setPreference]);

  const value = useMemo(
    () => ({ preference, resolvedTheme, setPreference, toggleTheme }),
    [preference, resolvedTheme, setPreference, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme harus digunakan di dalam ThemeProvider');
  }
  return ctx;
}

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      aria-pressed={isDark}
      data-testid="theme-toggle"
      className={cn(
        'inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-md border px-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors',
        'border-[var(--warna-border)] bg-[var(--warna-permukaan)] text-[var(--warna-teks-sekunder)]',
        'hover:border-[var(--warna-border-kuat)] hover:text-[var(--warna-teks-utama)]',
        className,
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-[var(--warna-aksen-emas)]" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{isDark ? 'Terang' : 'Gelap'}</span>
    </button>
  );
}
