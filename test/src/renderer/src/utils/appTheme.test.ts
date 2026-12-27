import {
  applyAppThemeToDocument,
  resolveAppTheme,
  THEME_SWITCHING_CLASS
} from '@renderer/utils/appTheme';
import { afterEach, describe, expect, it, vi } from 'vitest';

const createClassList = () => {
  const classes = new Set<string>();
  return {
    add: (...names: string[]) => names.forEach((name) => classes.add(name)),
    remove: (...names: string[]) => names.forEach((name) => classes.delete(name)),
    toggle: (name: string, force?: boolean) => {
      if (force === undefined) {
        if (classes.has(name)) {
          classes.delete(name);
          return false;
        }
        classes.add(name);
        return true;
      }
      if (force) classes.add(name);
      else classes.delete(name);
      return force;
    },
    contains: (name: string) => classes.has(name)
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('resolveAppTheme', () => {
  it('resolves explicit light and dark themes', () => {
    const current = { isDarkMode: true, useSystemTheme: false };

    expect(resolveAppTheme('light', current, true)).toEqual({
      isDarkMode: false,
      useSystemTheme: false
    });
    expect(resolveAppTheme('dark', current, false)).toEqual({
      isDarkMode: true,
      useSystemTheme: false
    });
  });

  it('resolves system theme from the current system preference', () => {
    const current = { isDarkMode: false, useSystemTheme: false };

    expect(resolveAppTheme('system', current, true)).toEqual({
      isDarkMode: true,
      useSystemTheme: true
    });
    expect(resolveAppTheme('system', current, false)).toEqual({
      isDarkMode: false,
      useSystemTheme: true
    });
  });

  it('toggles the current dark mode and leaves system mode', () => {
    expect(resolveAppTheme(undefined, { isDarkMode: false, useSystemTheme: true }, true)).toEqual({
      isDarkMode: true,
      useSystemTheme: false
    });
    expect(resolveAppTheme(undefined, { isDarkMode: true, useSystemTheme: false }, false)).toEqual({
      isDarkMode: false,
      useSystemTheme: false
    });
  });
});

describe('applyAppThemeToDocument', () => {
  it('applies dark theme classes immediately so CSS transitions can animate the swap', () => {
    const rootClassList = createClassList();
    const bodyClassList = createClassList();
    const root = { classList: rootClassList, style: { colorScheme: '' } };
    const body = { classList: bodyClassList };

    vi.stubGlobal('document', { documentElement: root, body });

    applyAppThemeToDocument(true);

    expect(rootClassList.contains('dark')).toBe(true);
    expect(rootClassList.contains('light')).toBe(false);
    expect(root.style.colorScheme).toBe('dark');
    expect(bodyClassList.contains('dark')).toBe(true);
    expect(bodyClassList.contains('light')).toBe(false);
  });

  it('switches back to light theme without leaving dark classes behind', () => {
    const rootClassList = createClassList();
    const bodyClassList = createClassList();
    const root = { classList: rootClassList, style: { colorScheme: '' } };
    const body = { classList: bodyClassList };

    vi.stubGlobal('document', { documentElement: root, body });

    applyAppThemeToDocument(true);
    applyAppThemeToDocument(false);

    expect(rootClassList.contains('dark')).toBe(false);
    expect(rootClassList.contains('light')).toBe(true);
    expect(root.style.colorScheme).toBe('light');
    expect(bodyClassList.contains('dark')).toBe(false);
    expect(bodyClassList.contains('light')).toBe(true);
  });

  it('uses a single view-transition cross-fade and suppresses per-element transitions', async () => {
    const rootClassList = createClassList();
    const bodyClassList = createClassList();
    const root = { classList: rootClassList, style: { colorScheme: '' } };
    const body = { classList: bodyClassList };
    let finishTransition: (() => void) | undefined;
    const finished = new Promise<void>((resolve) => {
      finishTransition = resolve;
    });
    const startViewTransition = vi.fn((update: () => void) => {
      update();
      return { finished };
    });

    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('document', {
      documentElement: root,
      body,
      startViewTransition,
      querySelector: () => null
    });

    applyAppThemeToDocument(true);

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(rootClassList.contains('dark')).toBe(true);
    expect(rootClassList.contains(THEME_SWITCHING_CLASS)).toBe(true);

    finishTransition?.();
    await finished;
    await Promise.resolve();

    expect(rootClassList.contains(THEME_SWITCHING_CLASS)).toBe(false);
  });

  it('skips view transition when reduced motion is enabled', () => {
    const rootClassList = createClassList();
    const bodyClassList = createClassList();
    const root = { classList: rootClassList, style: { colorScheme: '' } };
    const body = { classList: bodyClassList };
    const startViewTransition = vi.fn();

    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    vi.stubGlobal('document', {
      documentElement: root,
      body,
      startViewTransition,
      querySelector: () => null
    });

    applyAppThemeToDocument(true);

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(rootClassList.contains(THEME_SWITCHING_CLASS)).toBe(false);
    expect(rootClassList.contains('dark')).toBe(true);
  });
});
