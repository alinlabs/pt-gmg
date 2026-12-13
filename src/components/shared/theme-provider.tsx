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
const COOKIE_MAX_AGE_SECONDS = 31536000;

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function readThemeCookie(
  cookieHeader: string | null | undefined,
): ResolvedTheme | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex < 0) continue;
    const name = pair.slice(0, eqIndex).trim();
    if (name !== STORAGE_KEY) continue;
    const rawValue = pair.slice(eqIndex + 1).trim();
    if (rawValue === 'light' || rawValue === 'dark') {
      return rawValue;
    }
  }
  return null;
}

function writeThemeCookie(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${STORAGE_KEY}=${resolved}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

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
  return null;
}

export function ThemeProvider({
  children,
  initialTheme = 'dark',
}: {
  children: ReactNode;
  initialTheme?: ResolvedTheme;
}) {
  const [preference, setPreferenceState] =
    useState<ThemePreference>(initialTheme);
  const [resolvedTheme, setResolvedTheme] =
    useState<ResolvedTheme>(initialTheme);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initialPref: ThemePreference =
      stored === 'light' || stored === 'dark' || stored === 'system'
        ? stored
        : initialTheme;
    const nextResolved =
      initialPref === 'system' ? getSystemTheme() : initialPref;

    setPreferenceState(initialPref);
    setResolvedTheme(nextResolved);
    applyThemeToDocument(nextResolved);
    writeThemeCookie(nextResolved);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      const currentStored = window.localStorage.getItem(STORAGE_KEY);
      if (currentStored === 'system') {
        const sys = getSystemTheme();
        setResolvedTheme(sys);
        applyThemeToDocument(sys);
        writeThemeCookie(sys);
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [initialTheme]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    const resolved = next === 'system' ? getSystemTheme() : next;
    setResolvedTheme(resolved);
    applyThemeToDocument(resolved);
    writeThemeCookie(resolved);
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
  const label = isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      aria-pressed={isDark}
      data-testid="theme-toggle"
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-md bg-transparent text-[var(--warna-aksen-emas)] shrink-0 cursor-pointer transition-colors',
        'hover:bg-[var(--warna-permukaan-sekunder)]/50 hover:text-[var(--warna-aksen-emas-hover)]',
        className,
      )}
    >
      {isDark ? (
        <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
      ) : (
        <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}
