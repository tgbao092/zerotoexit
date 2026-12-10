import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../services/theme';

interface ThemeToggleButtonProps {
  theme: ThemeMode;
  onToggle: () => void;
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggleButton({
  theme,
  onToggle,
  showLabel = false,
  className = '',
}: ThemeToggleButtonProps) {
  const isDark = theme === 'dark';
  const nextLabel = isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={nextLabel}
      aria-pressed={isDark}
      title={nextLabel}
      className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] shadow-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 dark:shadow-none ${className}`}
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5 text-amber-400 transition-transform duration-200" aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5 text-slate-600 transition-transform duration-200" aria-hidden="true" />
      )}
      {showLabel && (
        <span className="whitespace-nowrap">{isDark ? 'Sáng' : 'Tối'}</span>
      )}
    </button>
  );
}
