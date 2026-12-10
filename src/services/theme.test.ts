import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  THEME_STORAGE_KEY,
  applyTheme,
  getStoredTheme,
  getSystemTheme,
  persistTheme,
  resolveInitialTheme,
} from './theme';

describe('theme service', () => {
  let store: Record<string, string>;
  let prefersDark = false;
  let classSet: Set<string>;
  let dataset: Record<string, string>;

  beforeEach(() => {
    store = {};
    prefersDark = false;
    classSet = new Set<string>();
    dataset = {};

    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => {
          store[key] = value;
        },
      },
      matchMedia: () => ({
        matches: prefersDark,
      }),
    });

    vi.stubGlobal('document', {
      documentElement: {
        classList: {
          toggle: (cls: string, force?: boolean) => {
            if (force) {
              classSet.add(cls);
              return true;
            }
            classSet.delete(cls);
            return false;
          },
        },
        dataset,
      },
    });
  });

  it('falls back to OS preference when localStorage has no saved theme', () => {
    expect(getStoredTheme()).toBeNull();
    prefersDark = false;
    expect(getSystemTheme()).toBe('light');
    expect(resolveInitialTheme()).toBe('light');

    prefersDark = true;
    expect(getSystemTheme()).toBe('dark');
    expect(resolveInitialTheme()).toBe('dark');
  });

  it('prefers stored theme over OS preference and ignores invalid stored values', () => {
    prefersDark = true;
    store[THEME_STORAGE_KEY] = 'light';
    expect(resolveInitialTheme()).toBe('light');

    store[THEME_STORAGE_KEY] = 'sepia';
    expect(getStoredTheme()).toBeNull();
    expect(resolveInitialTheme()).toBe('dark');
  });

  it('persists theme choice and updates documentElement class and data-theme', () => {
    persistTheme('dark');
    expect(store[THEME_STORAGE_KEY]).toBe('dark');

    applyTheme('dark');
    expect(classSet.has('dark')).toBe(true);
    expect(dataset.theme).toBe('dark');

    applyTheme('light');
    expect(classSet.has('dark')).toBe(false);
    expect(dataset.theme).toBe('light');
  });
});
